const supabase = require('../supabaseClient');

async function verifySupabaseToken(req, res, next) {
  try {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing Authorization header' });
    }
    const token = auth.split(' ')[1];

    // Use service_role client to get user by access token
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    req.user = data.user;
    next();
  } catch (err) {
    console.error('verifySupabaseToken error', err);
    res.status(500).json({ error: 'Auth verification error' });
  }
}

module.exports = { verifySupabaseToken };
