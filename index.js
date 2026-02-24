require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const supabase = require('./supabaseClient');
const apiRoutes = require('./routes/api');
const deliveryRoutes = require('./routes/delivery');
const serviceDeliveryRoutes = require('./routes/serviceDelivery');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(bodyParser.json({ limit: '5mb' }));
app.use(bodyParser.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.json({ ok: true, service: 'TradeStack Backend' });
});

// Health-check: reports whether Supabase is properly configured
app.get('/api/status', (req, res) => {
  res.json({
    ok: true,
    supabase: supabase.isConfigured ? 'connected' : 'not configured',
    mode: supabase.isConfigured ? 'live' : 'mock',
  });
});

app.use('/api', apiRoutes);
app.use('/api/delivery', deliveryRoutes);
app.use('/api/service-delivery', serviceDeliveryRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`TradeStack backend listening on port ${PORT}`);
});
