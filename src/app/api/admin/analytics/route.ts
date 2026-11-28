// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/* eslint-disable */

// Admin Analytics API - Get registration statistics
import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';

export async function GET(request: NextRequest) {
  try {
    console.log('📊 Fetching analytics data...');

    // Fetch all registrations from YC26
    const registrationsRef = adminDb.collection('camps').doc('YC26').collection('registrations');
    const snapshot = await registrationsRef.get();

    console.log(`📈 Found ${snapshot.size} registrations`);

    // Fetch all members to get complete data
    const membersRef = adminDb.collection('members');
    const membersSnapshot = await membersRef.get();
    const membersMap = new Map();
    membersSnapshot.docs.forEach(doc => {
      const data = doc.data();
      membersMap.set(data.member_id, data);
    });

    // Initialize counters
    const analytics = {
      total_registrations: snapshot.size,
      registration_types: {
        normal: 0,
        faithbox: 0,
        kids: 0,
      },
      marriage_status: {
        single: 0,
        married: 0,
        divorced: 0,
        widowed: 0,
        unknown: 0,
      },
      believer_status: {
        yes: 0,
        no: 0,
        unknown: 0,
      },
      gender: {
        M: 0,
        F: 0,
        unknown: 0,
      },
      age_groups: {
        '0-12': 0,
        '13-17': 0,
        '18-25': 0,
        '26-35': 0,
        '36-45': 0,
        '46-60': 0,
        '60+': 0,
        unknown: 0,
      },
      payment_status: {
        completed: 0,
        pending: 0,
        failed: 0,
      },
      payment_method: {
        cash: 0,
        online: 0,
        phonepe: 0,
        unknown: 0,
      },
      registered_by: {
        online: 0,
        frontdesk: 0,
        admin: 0,
        unknown: 0,
      },
      total_revenue: 0,
      average_payment: 0,
      faithbox_collected: 0,
      faithbox_pending: 0,
      daily_registrations: {},
      monthly_registrations: {},
    };

    // Process each registration
    snapshot.docs.forEach(doc => {
      const reg = doc.data();
      const member = membersMap.get(reg.member_id) || {};

      // Registration type
      const regType = reg.registration_type || 'normal';
      analytics.registration_types[regType] = (analytics.registration_types[regType] || 0) + 1;

      // Marriage status from member data
      const marriageStatus = member.marriage_status || 'unknown';
      analytics.marriage_status[marriageStatus] = (analytics.marriage_status[marriageStatus] || 0) + 1;

      // Believer status
      const believerStatus = member.believer === true ? 'yes' : member.believer === false ? 'no' : 'unknown';
      analytics.believer_status[believerStatus]++;

      // Gender
      const gender = reg.gender || member.gender || 'unknown';
      analytics.gender[gender] = (analytics.gender[gender] || 0) + 1;

      // Age groups
      const age = reg.age || member.age;
      if (age) {
        if (age <= 12) analytics.age_groups['0-12']++;
        else if (age <= 17) analytics.age_groups['13-17']++;
        else if (age <= 25) analytics.age_groups['18-25']++;
        else if (age <= 35) analytics.age_groups['26-35']++;
        else if (age <= 45) analytics.age_groups['36-45']++;
        else if (age <= 60) analytics.age_groups['46-60']++;
        else analytics.age_groups['60+']++;
      } else {
        analytics.age_groups.unknown++;
      }

      // Payment status
      const paymentStatus = reg.payment_status || 'pending';
      analytics.payment_status[paymentStatus] = (analytics.payment_status[paymentStatus] || 0) + 1;

      // Payment method
      const paymentMethod = reg.payment_method || 'unknown';
      analytics.payment_method[paymentMethod] = (analytics.payment_method[paymentMethod] || 0) + 1;

      // Registered by
      const registeredBy = reg.registered_by || 'unknown';
      analytics.registered_by[registeredBy] = (analytics.registered_by[registeredBy] || 0) + 1;

      // Revenue
      if (reg.payment_amount && reg.payment_status === 'completed') {
        analytics.total_revenue += reg.payment_amount;
      }

      // Faithbox collection status
      if (reg.registration_type === 'faithbox') {
        if (reg.collected_faithbox === true) {
          analytics.faithbox_collected++;
        } else {
          analytics.faithbox_pending++;
        }
      }

      // Daily registrations
      if (reg.registration_date) {
        const date = new Date(reg.registration_date).toISOString().split('T')[0];
        analytics.daily_registrations[date] = (analytics.daily_registrations[date] || 0) + 1;

        // Monthly registrations
        const month = date.substring(0, 7); // YYYY-MM
        analytics.monthly_registrations[month] = (analytics.monthly_registrations[month] || 0) + 1;
      }
    });

    // Calculate average payment
    if (analytics.payment_status.completed > 0) {
      analytics.average_payment = Math.round(analytics.total_revenue / analytics.payment_status.completed);
    }

    // Convert daily/monthly objects to sorted arrays
    analytics.daily_registrations_chart = Object.entries(analytics.daily_registrations)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30); // Last 30 days

    analytics.monthly_registrations_chart = Object.entries(analytics.monthly_registrations)
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month));

    console.log('✅ Analytics calculated successfully');

    return NextResponse.json({
      success: true,
      analytics,
      generated_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Analytics error:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch analytics',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
