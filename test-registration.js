/**
 * Test Service Provider Registration
 * 
 * This script tests if the service provider registration endpoint works
 * after running the database migration.
 */

require('dotenv').config();

const testRegistration = async () => {
  console.log('🧪 Testing Service Provider Registration\n');
  console.log('═'.repeat(60));
  
  const API_BASE = process.env.API_BASE || 'http://localhost:4000/api';
  const testProvider = {
    name: 'Test Delivery Driver',
    email: `test${Date.now()}@example.com`, // Unique email to avoid conflicts
    phone: '+1234567890',
    password: 'TestPassword123',
    vehicle_type: 'motorcycle',
    company_name: 'Test Delivery Co.',
    service_area: ['Downtown', 'Midtown']
  };
  
  console.log('\n📝 Test Data:');
  console.log(JSON.stringify({ ...testProvider, password: '[REDACTED]' }, null, 2));
  console.log('\n🌐 Endpoint:', `${API_BASE}/service-delivery/providers/register`);
  console.log('\n⏳ Sending registration request...\n');
  
  try {
    const response = await fetch(`${API_BASE}/service-delivery/providers/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(testProvider)
    });
    
    const data = await response.json();
    
    console.log('📊 Response Status:', response.status, response.statusText);
    console.log('📦 Response Data:', JSON.stringify(data, null, 2));
    console.log('');
    
    if (response.ok) {
      console.log('✅ SUCCESS! Service provider registration is working!');
      console.log('');
      console.log('Provider Details:');
      console.log('  • ID:', data.provider?.id);
      console.log('  • Name:', data.provider?.name);
      console.log('  • Email:', data.provider?.email);
      console.log('  • Phone:', data.provider?.phone);
      console.log('  • Vehicle Type:', data.provider?.vehicle_type);
      console.log('  • Status:', data.provider?.status);
    } else {
      console.log('❌ FAILED! Registration returned an error.');
      console.log('');
      console.log('Error Details:');
      console.log('  • Error:', data.error);
      if (data.details) {
        console.log('  • Details:', data.details);
      }
      
      if (response.status === 500 && data.error?.includes('table')) {
        console.log('\n💡 Tip: Make sure you ran the migration SQL in Supabase Dashboard');
      }
    }
    
  } catch (err) {
    console.log('❌ REQUEST FAILED!');
    console.log('');
    console.log('Error:', err.message);
    console.log('');
    
    if (err.message.includes('fetch') || err.message.includes('ECONNREFUSED')) {
      console.log('💡 Tip: Make sure your server is running on port 4000');
      console.log('   Run: npm run dev (in the server directory)');
    }
  }
  
  console.log('\n' + '═'.repeat(60));
};

testRegistration();
