const supabaseSettings = require('./_supabase.js');

module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({error:'Method not allowed'});
  const supabase = supabaseSettings();
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  return res.status(200).json({
    supabaseUrl: supabase.url,
    supabasePublishableKey: supabase.key,
    googleClientId: /^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId) ? clientId : ''
  });
};
