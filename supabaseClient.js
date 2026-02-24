const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

const isConfigured = SUPABASE_URL && SUPABASE_SERVICE_KEY && 
  SUPABASE_URL !== 'https://your-project.supabase.co' &&
  SUPABASE_SERVICE_KEY !== 'your-service-role-key-here';

if (!isConfigured) {
  console.warn('\n⚠️  WARNING: Supabase is not configured!');
  console.warn('The server will run in MOCK MODE with limited functionality.');
  console.warn('To enable full features, configure .env with:');
  console.warn('  SUPABASE_URL=https://your-project.supabase.co');
  console.warn('  SUPABASE_SERVICE_KEY=your-service-role-key\n');
}

// Create real client or mock client
const supabase = isConfigured 
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
      auth: {
        persistSession: false
      }
    })
  : {
      // Mock client for development without Supabase
      from: (table) => {
        const mockChain = {
          _table: table,
          select: function(columns) { 
            this._columns = columns;
            return this; 
          },
          insert: function(data) { 
            this._operation = 'insert';
            this._data = Array.isArray(data) ? data : [data];
            // Generate mock ID for inserted data
            if (this._data.length > 0) {
              this._data = this._data.map(item => ({
                ...item,
                id: item.id || `mock-${Math.random().toString(36).substr(2, 9)}`,
                created_at: item.created_at || new Date().toISOString(),
                updated_at: item.updated_at || new Date().toISOString()
              }));
            }
            return this; 
          },
          update: function(data) { 
            this._operation = 'update';
            this._data = data;
            return this; 
          },
          delete: function() { 
            this._operation = 'delete';
            return this; 
          },
          eq: function(col, val) { 
            this._filter = { col, val };
            return this; 
          },
          single: function() { 
            this._single = true;
            return this; 
          },
          order: function(col, opts) { 
            return this; 
          },
          then: function(resolve) {
            // Make it thenable (promise-like)
            let resultData;
            
            if (this._operation === 'insert') {
              resultData = this._single ? this._data?.[0] : this._data;
            } else if (this._operation === 'update' && this._filter) {
              // For update, return the updated data with the filter applied
              resultData = this._single 
                ? { ...this._data, id: this._filter.val }
                : [{ ...this._data, id: this._filter.val }];
            } else {
              resultData = this._single 
                ? this._data?.[0] || null
                : this._data || [];
            }
            
            const result = { data: resultData, error: null };
            return Promise.resolve(result).then(resolve);
          }
        };
        return mockChain;
      },
      auth: {
        getUser: (token) => Promise.resolve({ 
          data: { user: { id: 'mock-user-id', email: 'mock@example.com' } }, 
          error: null 
        })
      }
    };

supabase.isConfigured = isConfigured;
module.exports = supabase;
