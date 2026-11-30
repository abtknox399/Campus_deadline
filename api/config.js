module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({error:'Method not allowed'});
  const url = process.env.SUPABASE_URL || 'https://sqchdcnnwjifoparptbb.supabase.co';
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_mTvSSW4sfxcDZmbrGJLGuw_2woSGppL";
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  // Never return service-role, secret, or arbitrary JWT keys.
  let publicKey = /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
  if (!publicKey && key.startsWith('eyJ')) {
    try { publicKey = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role === 'anon'; } catch {}
  }
  return res.status(200).json({
    supabaseUrl: /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) ? url : '',
    supabasePublishableKey: publicKey ? key : '',
    googleClientId: /^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId) ? clientId : ''
  });
};
