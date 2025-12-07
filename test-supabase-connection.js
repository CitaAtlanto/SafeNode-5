/**
 * SWARMNODE - Supabase Connection Test Script
 * 
 * This script tests your Supabase connection and verifies all required tables exist.
 * 
 * Usage:
 *   1. Create .env file with EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
 *   2. Run: node test-supabase-connection.js
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Try to load .env file
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const [key, ...valueParts] = line.split('=');
    if (key && valueParts.length > 0) {
      const value = valueParts.join('=').trim().replace(/^["']|["']$/g, '');
      process.env[key.trim()] = value;
    }
  });
  console.log('✅ Loaded .env file\n');
} else {
  console.log('⚠️  No .env file found. Using process.env\n');
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

console.log('🔍 Configuration Check:');
console.log(`   URL: ${supabaseUrl ? '✓ Set' : '✗ Missing'}`);
console.log(`   Key: ${supabaseKey ? '✓ Set' : '✗ Missing'}\n`);

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials!');
  console.error('   Please create .env file with:');
  console.error('   EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co');
  console.error('   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key');
  process.exit(1);
}

// Validate URL format
if (!supabaseUrl.includes('supabase') || supabaseUrl.includes('demo')) {
  console.error('❌ Invalid Supabase URL format!');
  console.error('   URL should be: https://xxxxx.supabase.co');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function testConnection() {
  console.log('🧪 Testing Supabase Connection...\n');
  console.log('─'.repeat(50));

  let allTestsPassed = true;

  // Test 1: Basic connection
  console.log('\n1️⃣  Testing basic connection...');
  try {
    const { data, error } = await supabase.from('markers').select('id').limit(1);
    if (error) throw error;
    console.log('   ✅ Database connection: OK');
  } catch (e) {
    console.error(`   ❌ Database connection failed: ${e.message}`);
    allTestsPassed = false;
  }

  // Test 2: Check all required tables
  console.log('\n2️⃣  Checking required tables...');
  const requiredTables = [
    'profiles',
    'markers',
    'alerts',
    'conversations',
    'messages',
    'affected_areas',
    'user_reports',
    'geofences',
    'user_locations'
  ];

  const tableResults = {};
  for (const table of requiredTables) {
    try {
      const { error } = await supabase.from(table).select('id').limit(1);
      if (error) {
        if (error.code === 'PGRST116') {
          tableResults[table] = { exists: false, error: 'Table does not exist' };
        } else {
          tableResults[table] = { exists: true, error: error.message };
        }
      } else {
        tableResults[table] = { exists: true, error: null };
      }
    } catch (e) {
      tableResults[table] = { exists: false, error: e.message };
    }
  }

  for (const [table, result] of Object.entries(tableResults)) {
    if (result.exists && !result.error) {
      console.log(`   ✅ Table '${table}': OK`);
    } else if (!result.exists) {
      console.error(`   ❌ Table '${table}': MISSING`);
      console.error(`      Run supabase/schema.sql to create it`);
      allTestsPassed = false;
    } else {
      console.error(`   ⚠️  Table '${table}': ${result.error}`);
      allTestsPassed = false;
    }
  }

  // Test 3: Check authentication
  console.log('\n3️⃣  Testing authentication service...');
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;
    console.log('   ✅ Auth service: OK');
    console.log(`   ℹ️  Current session: ${session ? 'Active' : 'None'}`);
  } catch (e) {
    console.error(`   ❌ Auth service failed: ${e.message}`);
    allTestsPassed = false;
  }

  // Test 4: Check storage buckets
  console.log('\n4️⃣  Checking storage buckets...');
  const requiredBuckets = ['alerts', 'reports', 'avatars'];
  for (const bucket of requiredBuckets) {
    try {
      const { data, error } = await supabase.storage.from(bucket).list('', { limit: 1 });
      if (error) {
        if (error.message.includes('not found') || error.statusCode === '404') {
          console.error(`   ⚠️  Bucket '${bucket}': MISSING (create it in Storage section)`);
        } else {
          console.error(`   ⚠️  Bucket '${bucket}': ${error.message}`);
        }
      } else {
        console.log(`   ✅ Bucket '${bucket}': OK`);
      }
    } catch (e) {
      console.error(`   ⚠️  Bucket '${bucket}': ${e.message}`);
    }
  }

  // Test 5: Check RLS policies
  console.log('\n5️⃣  Checking Row Level Security...');
  try {
    // Try to read markers (should work even if empty)
    const { error } = await supabase.from('markers').select('id').limit(1);
    if (error && error.code === '42501') {
      console.error('   ⚠️  RLS might be blocking access');
      console.error('      Check RLS policies in Supabase Dashboard');
    } else {
      console.log('   ✅ RLS policies: OK (basic access works)');
    }
  } catch (e) {
    console.error(`   ⚠️  RLS check failed: ${e.message}`);
  }

  // Test 6: Check realtime
  console.log('\n6️⃣  Checking Realtime service...');
  try {
    const channel = supabase.channel('test-channel');
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log('   ✅ Realtime service: OK');
        channel.unsubscribe();
      }
    });
    // Wait a bit for subscription
    await new Promise(resolve => setTimeout(resolve, 2000));
  } catch (e) {
    console.error(`   ⚠️  Realtime check: ${e.message}`);
  }

  // Summary
  console.log('\n' + '─'.repeat(50));
  if (allTestsPassed) {
    console.log('\n✅ All critical tests passed!');
    console.log('   Your Supabase is ready for production use.');
    console.log('\n📝 Next steps:');
    console.log('   1. Set EXPO_PUBLIC_DEMO_MODE=false in .env');
    console.log('   2. Restart Expo with: npx expo start --clear');
    console.log('   3. Test the app features');
  } else {
    console.log('\n⚠️  Some tests failed.');
    console.log('   Please fix the issues above before disabling demo mode.');
    console.log('\n📝 Common fixes:');
    console.log('   - Run supabase/schema.sql in SQL Editor');
    console.log('   - Create missing storage buckets');
    console.log('   - Check RLS policies');
  }
  console.log('');
}

// Run tests
testConnection().catch(console.error);


