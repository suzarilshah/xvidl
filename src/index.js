/**
 * xvidl - X/Twitter Video Downloader Worker
 * Extracts highest quality video URLs from tweets
 */

export default {
  async fetch(request, env) {
    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    // Only accept POST
    if (request.method !== 'POST') {
      return jsonResponse({ error: 'POST required' }, 405);
    }

    try {
      const body = await request.json();
      const { url } = body;

      // Validate URL
      if (!url || !isValidTweetUrl(url)) {
        return jsonResponse({ error: 'Invalid tweet URL' }, 400);
      }

      // Extract video
      const videoUrl = await extractVideo(url);
      if (!videoUrl) {
        return jsonResponse({ error: 'No video found in tweet' }, 404);
      }

      return jsonResponse({ video: videoUrl });
    } catch (e) {
      return jsonResponse({ error: e.message || 'Internal error' }, 500);
    }
  },
};

/**
 * Validate tweet URL format
 */
function isValidTweetUrl(url) {
  return /^https?:\/\/(x\.com|twitter\.com|mobile\.twitter\.com)\/.+\/status\/\d+/.test(url);
}

/**
 * Extract tweet ID from URL
 */
function getTweetId(url) {
  const match = url.match(/status\/(\d+)/);
  return match ? match[1] : null;
}

/**
 * Extract highest quality video URL from tweet
 */
async function extractVideo(tweetUrl) {
  const tweetId = getTweetId(tweetUrl);
  if (!tweetId) return null;

  // Try multiple extraction methods in order of reliability
  const methods = [
    () => tryFxTwitter(tweetId),
    () => tryVxTwitter(tweetId),
    () => trySyndication(tweetId),
  ];

  for (const method of methods) {
    try {
      const result = await method();
      if (result) return result;
    } catch {
      continue;
    }
  }

  return null;
}

/**
 * Method 1: fxtwitter API
 */
async function tryFxTwitter(tweetId) {
  const response = await fetch(`https://api.fxtwitter.com/status/${tweetId}`, {
    headers: { 'User-Agent': 'xvidl/1.0' },
  });

  if (!response.ok) return null;

  const data = await response.json();
  const media = data?.tweet?.media?.videos?.[0];

  if (!media) return null;

  // Get highest bitrate mp4
  if (media.variants?.length) {
    return getHighestQualityMp4(media.variants);
  }

  return media.url || null;
}

/**
 * Method 2: vxtwitter API
 */
async function tryVxTwitter(tweetId) {
  const response = await fetch(`https://api.vxtwitter.com/status/${tweetId}`, {
    headers: { 'User-Agent': 'xvidl/1.0' },
  });

  if (!response.ok) return null;

  const data = await response.json();

  // Check for video in media_extended
  const video = data?.media_extended?.find(m => m.type === 'video');
  return video?.url || null;
}

/**
 * Method 3: Twitter syndication endpoint
 */
async function trySyndication(tweetId) {
  const response = await fetch(
    `https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&token=0`,
    {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      },
    }
  );

  if (!response.ok) return null;

  const data = await response.json();
  const variants = data?.video?.variants;

  if (!variants?.length) return null;

  return getHighestQualityMp4(
    variants.map(v => ({
      content_type: v.type,
      bitrate: v.bitrate,
      url: v.src,
    }))
  );
}

/**
 * Select highest quality mp4 from variants
 */
function getHighestQualityMp4(variants) {
  const mp4s = variants.filter(
    v => v.content_type === 'video/mp4' || v.type === 'video/mp4'
  );

  if (!mp4s.length) return null;

  // Sort by bitrate descending
  mp4s.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

  return mp4s[0].url || mp4s[0].src || null;
}

/**
 * JSON response helper
 */
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
