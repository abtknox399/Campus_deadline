/* Public Supabase settings shared by the API functions. */
module.exports = function supabaseSettings() {
  const url = process.env.SUPABASE_URL || 'https://sqchdcnnwjifoparptbb.supabase.co';
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_mTvSSW4sfxcDZmbrGJLGuw_2woSGppL";
  // Never return service-role, secret, or arbitrary JWT keys.
  let publicKey = /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
  if (!publicKey && key.startsWith('eyJ')) {
    try { publicKey = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role === 'anon'; } catch {}
  }
  return {
    url: /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) ? url : '',
    key: publicKey ? key : ''
  };
};
