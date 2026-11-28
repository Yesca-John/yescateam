// Admin Contributors Page - Manage YESCA Contributors
'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Users, 
  UserPlus, 
  Trash2, 
  Search,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Phone,
  MapPin,
  Church,
  Calendar,
  UserCheck
} from 'lucide-react';

interface Contributor {
  member_id: string;
  name: string;
  phone_number: string;
  church_name: string;
  address: string;
  added_at: string;
  added_by: string;
  warning?: string;
}

export default function ContributorsPage() {
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [memberId, setMemberId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchContributors = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/contributors');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch contributors');
      }

      setContributors(data.contributors);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContributors();
  }, []);

  const handleAddContributor = async () => {
    if (!memberId.trim()) {
      setError('Please enter a Member ID');
      return;
    }

    setAdding(true);
    setError(null);
    setSuccess(null);

    try {
      // Send member ID as-is (API will handle conversion)
      const response = await fetch('/api/admin/contributors/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ member_id: memberId.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to add contributor');
      }

      setSuccess(`${data.contributor.name} added as contributor!`);
      setMemberId('');
      
      // Refresh the list
      await fetchContributors();

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveContributor = async (contributorId: string, name: string) => {
    if (!confirm(`Are you sure you want to remove ${name} from contributors?`)) {
      return;
    }

    setRemoving(contributorId);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/admin/contributors?member_id=${contributorId}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to remove contributor');
      }

      setSuccess(`${name} removed from contributors`);
      
      // Refresh the list
      await fetchContributors();

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setRemoving(null);
    }
  };

  // Filter contributors based on search term
  const filteredContributors = contributors.filter(contributor => 
    contributor.member_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    contributor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    contributor.phone_number.includes(searchTerm) ||
    contributor.church_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <Users className="w-7 h-7 text-orange-600" />
                YESCA Contributors
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Manage team members who contribute to camp organization
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm text-gray-500">Total Contributors</p>
                <p className="text-2xl font-bold text-orange-600">{contributors.length}</p>
              </div>
              <Button
                onClick={fetchContributors}
                variant="outline"
                disabled={loading}
                className="flex items-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
          </div>

          {/* Add Contributor Form */}
          <div className="bg-gradient-to-r from-orange-50 to-red-50 rounded-lg p-5 border border-orange-200">
            <h2 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-orange-600" />
              Add New Contributor
            </h2>
            <div className="flex gap-3">
              <div className="flex-1">
                <input
                  type="text"
                  placeholder="Enter last 4 digits of Member ID (e.g., 0014 for YESCA0014)"
                  value={memberId}
                  onChange={(e) => setMemberId(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleAddContributor()}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm"
                  disabled={adding}
                  maxLength={4}
                />
              </div>
              <Button
                onClick={handleAddContributor}
                disabled={!memberId.trim() || adding}
                className="bg-orange-600 hover:bg-orange-700 px-6"
              >
                {adding ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 mr-2" />
                    Add Contributor
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Success/Error Messages */}
          {success && (
            <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-2 text-green-800">
              <CheckCircle2 className="w-5 h-5" />
              <span className="font-medium">{success}</span>
            </div>
          )}

          {error && (
            <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-2 text-red-800">
              <AlertCircle className="w-5 h-5" />
              <span className="font-medium">{error}</span>
            </div>
          )}
        </div>

        {/* Search Bar */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by Member ID, Name, Phone, or Church..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Contributors Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-orange-600" />
              Contributors List ({filteredContributors.length})
            </h2>
          </div>

          {loading ? (
            <div className="p-12 text-center">
              <Loader2 className="w-12 h-12 text-orange-600 animate-spin mx-auto mb-4" />
              <p className="text-gray-600">Loading contributors...</p>
            </div>
          ) : filteredContributors.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-600 font-medium">No contributors found</p>
              {searchTerm && (
                <p className="text-sm text-gray-500 mt-2">Try a different search term</p>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Member ID
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Phone Number
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Church Place
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Address
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Added
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredContributors.map((contributor) => (
                    <tr key={contributor.member_id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-mono font-bold text-orange-600">
                          {contributor.member_id}
                        </span>
                        {contributor.warning && (
                          <span className="ml-2 text-xs text-red-500">({contributor.warning})</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-medium text-gray-900">{contributor.name}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Phone className="w-4 h-4 text-gray-400" />
                          {contributor.phone_number}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Church className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          <span className="line-clamp-2">{contributor.church_name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          <span className="line-clamp-2 max-w-xs">{contributor.address}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <Calendar className="w-3 h-3" />
                          {new Date(contributor.added_at).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <Button
                          onClick={() => handleRemoveContributor(contributor.member_id, contributor.name)}
                          disabled={removing === contributor.member_id}
                          variant="outline"
                          size="sm"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                        >
                          {removing === contributor.member_id ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                              Removing...
                            </>
                          ) : (
                            <>
                              <Trash2 className="w-4 h-4 mr-1" />
                              Remove
                            </>
                          )}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
