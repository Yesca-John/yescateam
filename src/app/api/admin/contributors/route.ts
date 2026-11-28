// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/* eslint-disable */

// Admin Contributors API - Manage YESCA Contributors
import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';

// GET - Fetch all contributors with member details
export async function GET(request: NextRequest) {
  try {
    console.log('📋 Fetching contributors...');

    // Get all contributors from contributors_fd
    const contributorsRef = adminDb.collection('camps').doc('YC26').collection('contributors_fd');
    const contributorsSnapshot = await contributorsRef.get();

    console.log(`Found ${contributorsSnapshot.size} contributors`);

    // Get member details for each contributor
    const contributors = [];
    for (const doc of contributorsSnapshot.docs) {
      const contributorData = doc.data();
      const memberId = contributorData.member_id;

      // Fetch full member details
      const memberDoc = await adminDb.collection('members').doc(memberId).get();
      
      if (memberDoc.exists) {
        const memberData = memberDoc.data();
        contributors.push({
          member_id: memberId,
          name: contributorData.name,
          phone_number: contributorData.phone_number,
          church_name: memberData.church_name || 'N/A',
          address: memberData.address || 'N/A',
          added_at: contributorData.added_at,
          added_by: contributorData.added_by,
        });
      } else {
        // Member deleted but still in contributors
        contributors.push({
          member_id: memberId,
          name: contributorData.name,
          phone_number: contributorData.phone_number,
          church_name: 'N/A',
          address: 'N/A',
          added_at: contributorData.added_at,
          added_by: contributorData.added_by,
          warning: 'Member not found',
        });
      }
    }

    // Sort by added date (newest first)
    contributors.sort((a, b) => {
      const dateA = new Date(a.added_at || 0).getTime();
      const dateB = new Date(b.added_at || 0).getTime();
      return dateB - dateA;
    });

    console.log('✅ Contributors fetched successfully');

    return NextResponse.json({
      success: true,
      contributors,
      total: contributors.length,
    });
  } catch (error) {
    console.error('Error fetching contributors:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch contributors',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// DELETE - Remove a contributor
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const memberId = searchParams.get('member_id');

    if (!memberId) {
      return NextResponse.json(
        { error: 'Member ID is required' },
        { status: 400 }
      );
    }

    console.log('🗑️ Removing contributor:', memberId);

    // Delete from contributors_fd
    const contributorRef = adminDb.collection('camps').doc('YC26').collection('contributors_fd').doc(memberId);
    const contributorDoc = await contributorRef.get();

    if (!contributorDoc.exists) {
      return NextResponse.json(
        { error: 'Contributor not found' },
        { status: 404 }
      );
    }

    await contributorRef.delete();

    // Create audit log
    await adminDb.collection('audit_logs').add({
      action: 'contributor_removed',
      resource_type: 'contributor',
      resource_id: memberId,
      actor_type: 'admin',
      actor_id: 'admin_panel',
      details: {
        member_id: memberId,
      },
      timestamp: new Date().toISOString(),
    });

    console.log('✅ Contributor removed successfully');

    return NextResponse.json({
      success: true,
      message: 'Contributor removed successfully',
    });
  } catch (error) {
    console.error('Error removing contributor:', error);
    return NextResponse.json(
      {
        error: 'Failed to remove contributor',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
