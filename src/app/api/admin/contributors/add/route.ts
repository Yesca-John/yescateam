// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/* eslint-disable */

// Add Contributor API - Add member as contributor
import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';

export async function POST(request: NextRequest) {
  try {
    let { member_id } = await request.json();

    if (!member_id || typeof member_id !== 'string') {
      return NextResponse.json(
        { error: 'Valid Member ID is required' },
        { status: 400 }
      );
    }

    // Convert 4-digit input to full member ID format
    member_id = member_id.trim();
    if (/^\d{4}$/.test(member_id)) {
      // If only 4 digits provided, prepend "YESCA"
      member_id = `YESCA${member_id}`;
    }

    console.log('➕ Adding contributor:', member_id);

    // Check if member exists
    const memberRef = adminDb.collection('members').doc(member_id);
    const memberDoc = await memberRef.get();

    if (!memberDoc.exists) {
      console.log('❌ Member not found:', member_id);
      return NextResponse.json(
        { error: 'Member not found. Please check the Member ID.' },
        { status: 404 }
      );
    }

    const memberData = memberDoc.data();
    console.log('✅ Member found:', memberData.full_name);

    // Check if already a contributor
    const contributorRef = adminDb.collection('camps').doc('YC26').collection('contributors_fd').doc(member_id);
    const contributorDoc = await contributorRef.get();

    if (contributorDoc.exists) {
      console.log('⚠️ Already a contributor');
      return NextResponse.json(
        { error: 'This member is already a contributor.' },
        { status: 409 }
      );
    }

    // Create contributor document
    const timestamp = new Date().toISOString();
    const contributorData = {
      member_id: member_id,
      name: memberData.full_name,
      phone_number: memberData.phone_number,
      added_at: timestamp,
      added_by: 'admin', // Can be updated to use actual admin email from auth
    };

    await contributorRef.set(contributorData);

    console.log('✅ Contributor added successfully');

    // Create audit log
    await adminDb.collection('audit_logs').add({
      action: 'contributor_added',
      resource_type: 'contributor',
      resource_id: member_id,
      actor_type: 'admin',
      actor_id: 'admin_panel',
      details: {
        member_id: member_id,
        name: memberData.full_name,
      },
      timestamp,
    });

    // Return contributor info with church and address
    return NextResponse.json({
      success: true,
      message: 'Contributor added successfully',
      contributor: {
        member_id: member_id,
        name: memberData.full_name,
        phone_number: memberData.phone_number,
        church_name: memberData.church_name,
        address: memberData.address,
        added_at: timestamp,
      },
    });
  } catch (error) {
    console.error('Error adding contributor:', error);
    return NextResponse.json(
      {
        error: 'Failed to add contributor',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
