// Admin Analytics Page - Registration Statistics & Charts
'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { 
  BarChart3, 
  PieChart as PieChartIcon, 
  TrendingUp, 
  Users, 
  DollarSign, 
  Calendar,
  RefreshCw,
  Loader2,
  Heart,
  UserCheck,
  Package,
  Download,
  Activity
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
} from 'recharts';

interface Analytics {
  total_registrations: number;
  registration_types: Record<string, number>;
  marriage_status: Record<string, number>;
  believer_status: Record<string, number>;
  gender: Record<string, number>;
  age_groups: Record<string, number>;
  payment_status: Record<string, number>;
  payment_method: Record<string, number>;
  registered_by: Record<string, number>;
  total_revenue: number;
  average_payment: number;
  faithbox_collected: number;
  faithbox_pending: number;
  daily_registrations_chart: Array<{ date: string; count: number }>;
  monthly_registrations_chart: Array<{ month: string; count: number }>;
}

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/analytics');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch analytics');
      }

      setAnalytics(data.analytics);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const getPercentage = (value: number, total: number) => {
    return total > 0 ? ((value / total) * 100).toFixed(1) : '0.0';
  };

  const COLORS = {
    primary: ['#f97316', '#dc2626', '#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#6366f1'],
    gradient: ['#f97316', '#fb923c', '#fdba74', '#fed7aa'],
    status: {
      completed: '#10b981',
      pending: '#f59e0b',
      failed: '#ef4444',
    },
    believer: {
      yes: '#10b981',
      no: '#ef4444',
    },
    gender: {
      M: '#3b82f6',
      F: '#ec4899',
    }
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white px-4 py-2 rounded-lg shadow-lg border border-gray-200">
          <p className="font-semibold text-gray-900">{payload[0].name}</p>
          <p className="text-gray-600">{payload[0].value} registrations</p>
          <p className="text-sm text-gray-500">
            {getPercentage(payload[0].value, analytics?.total_registrations || 1)}%
          </p>
        </div>
      );
    }
    return null;
  };

  const renderPieChart = (data: Record<string, number>, title: string, colors: string[]) => {
    const chartData = Object.entries(data)
      .filter(([key]) => key !== 'unknown')
      .map(([name, value]) => ({ name, value }));

    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <PieChartIcon className="w-5 h-5 text-orange-600" />
          {title}
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name, percent }) => `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`}
              outerRadius={100}
              fill="#8884d8"
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const renderBarChart = (data: Array<{ date?: string; month?: string; count: number }>, title: string) => {
    const chartData = data.map(item => ({
      name: item.date || item.month || '',
      registrations: item.count,
    }));

    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-orange-600" />
          {title}
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis 
              dataKey="name" 
              tick={{ fontSize: 12 }}
              angle={-45}
              textAnchor="end"
              height={80}
            />
            <YAxis />
            <Tooltip 
              contentStyle={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px' }}
            />
            <Bar dataKey="registrations" fill="#f97316" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const renderLineChart = (data: Array<{ date?: string; month?: string; count: number }>, title: string) => {
    const chartData = data.map(item => ({
      name: item.date || item.month || '',
      registrations: item.count,
    }));

    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Activity className="w-5 h-5 text-orange-600" />
          {title}
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis 
              dataKey="name" 
              tick={{ fontSize: 12 }}
              angle={-45}
              textAnchor="end"
              height={80}
            />
            <YAxis />
            <Tooltip 
              contentStyle={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px' }}
            />
            <Line 
              type="monotone" 
              dataKey="registrations" 
              stroke="#f97316" 
              strokeWidth={3}
              dot={{ fill: '#f97316', r: 5 }}
              activeDot={{ r: 8 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const renderAreaChart = (data: Array<{ date?: string; month?: string; count: number }>, title: string) => {
    const chartData = data.map(item => ({
      name: item.date || item.month || '',
      registrations: item.count,
    }));

    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-orange-600" />
          {title}
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="colorRegistrations" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f97316" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#f97316" stopOpacity={0.1}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis 
              dataKey="name" 
              tick={{ fontSize: 12 }}
              angle={-45}
              textAnchor="end"
              height={80}
            />
            <YAxis />
            <Tooltip 
              contentStyle={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px' }}
            />
            <Area 
              type="monotone" 
              dataKey="registrations" 
              stroke="#f97316" 
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorRegistrations)" 
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const renderRadialBarChart = (data: Record<string, number>, title: string) => {
    const total = Object.values(data).reduce((sum, val) => sum + val, 0);
    const chartData = Object.entries(data)
      .filter(([key]) => key !== 'unknown')
      .map(([name, value], index) => ({
        name,
        value,
        fill: COLORS.primary[index % COLORS.primary.length],
      }));

    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <PieChartIcon className="w-5 h-5 text-orange-600" />
          {title}
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <RadialBarChart 
            cx="50%" 
            cy="50%" 
            innerRadius="10%" 
            outerRadius="90%" 
            data={chartData}
            startAngle={90}
            endAngle={-270}
          >
            <RadialBar
              label={{ position: 'insideStart', fill: '#fff', fontSize: 12 }}
              background
              dataKey="value"
            />
            <Legend 
              iconSize={10}
              layout="vertical"
              verticalAlign="middle"
              align="right"
            />
            <Tooltip content={<CustomTooltip />} />
          </RadialBarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-orange-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md">
          <h2 className="text-lg font-semibold text-red-900 mb-2">Error Loading Analytics</h2>
          <p className="text-red-700 mb-4">{error}</p>
          <Button onClick={fetchAnalytics} className="bg-red-600 hover:bg-red-700">
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  if (!analytics) return null;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <TrendingUp className="w-6 h-6 text-orange-600" />
                Analytics Dashboard
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                YC26 Registration Statistics & Insights
              </p>
            </div>
            <div className="flex gap-3">
              <Button
                onClick={fetchAnalytics}
                variant="outline"
                className="flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </Button>
              <Button
                onClick={() => {
                  const blob = new Blob([JSON.stringify(analytics, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `yc26-analytics-${new Date().toISOString().split('T')[0]}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="bg-orange-600 hover:bg-orange-700 flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Export
              </Button>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-gradient-to-br from-orange-500 to-red-500 rounded-xl p-6 text-white">
            <div className="flex items-center justify-between mb-2">
              <Users className="w-8 h-8 opacity-80" />
              <div className="text-right">
                <p className="text-sm opacity-90">Total Registrations</p>
                <p className="text-3xl font-bold">{analytics.total_registrations}</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl p-6 text-white">
            <div className="flex items-center justify-between mb-2">
              <DollarSign className="w-8 h-8 opacity-80" />
              <div className="text-right">
                <p className="text-sm opacity-90">Total Revenue</p>
                <p className="text-3xl font-bold">₹{analytics.total_revenue.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl p-6 text-white">
            <div className="flex items-center justify-between mb-2">
              <BarChart3 className="w-8 h-8 opacity-80" />
              <div className="text-right">
                <p className="text-sm opacity-90">Average Payment</p>
                <p className="text-3xl font-bold">₹{analytics.average_payment}</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl p-6 text-white">
            <div className="flex items-center justify-between mb-2">
              <Package className="w-8 h-8 opacity-80" />
              <div className="text-right">
                <p className="text-sm opacity-90">Faithbox Pending</p>
                <p className="text-3xl font-bold">{analytics.faithbox_pending}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Registration Types - Pie Chart */}
          {renderPieChart(
            analytics.registration_types,
            'Registration Types Distribution',
            COLORS.primary
          )}

          {/* Marriage Status - Radial Bar Chart */}
          {renderRadialBarChart(
            analytics.marriage_status,
            'Marriage Status'
          )}

          {/* Believer Status - Pie Chart */}
          {renderPieChart(
            analytics.believer_status,
            'రక్షింపబడినారా (Believer Status)',
            [COLORS.believer.yes, COLORS.believer.no]
          )}

          {/* Gender Distribution - Pie Chart */}
          {renderPieChart(
            analytics.gender,
            'Gender Distribution',
            [COLORS.gender.M, COLORS.gender.F]
          )}

          {/* Age Groups - Bar Chart */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-orange-600" />
              Age Groups Distribution
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart 
                data={Object.entries(analytics.age_groups)
                  .filter(([key]) => key !== 'unknown')
                  .map(([name, value]) => ({ name, count: value }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                />
                <Bar dataKey="count" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Payment Status - Pie Chart */}
          {renderPieChart(
            analytics.payment_status,
            'Payment Status',
            [COLORS.status.completed, COLORS.status.pending, COLORS.status.failed]
          )}

          {/* Payment Method - Radial Bar Chart */}
          {renderRadialBarChart(
            analytics.payment_method,
            'Payment Method Distribution'
          )}

          {/* Registered By - Pie Chart */}
          {renderPieChart(
            analytics.registered_by,
            'Registration Source',
            COLORS.primary
          )}
        </div>

        {/* Time Series Charts - Full Width */}
        <div className="space-y-6 mb-6">
          {/* Daily Registrations - Area Chart */}
          {renderAreaChart(
            analytics.daily_registrations_chart,
            'Daily Registrations Trend (Last 30 Days)'
          )}

          {/* Daily Registrations - Line Chart */}
          {renderLineChart(
            analytics.daily_registrations_chart,
            'Daily Registrations Pattern'
          )}

          {/* Daily Registrations - Bar Chart */}
          {renderBarChart(
            analytics.daily_registrations_chart,
            'Daily Registrations Volume'
          )}

          {/* Monthly Registrations - Bar Chart */}
          {renderBarChart(
            analytics.monthly_registrations_chart,
            'Monthly Registrations Comparison'
          )}
        </div>

        {/* Additional Stats */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mt-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Heart className="w-5 h-5 text-red-500" />
            Faithbox Status
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <p className="text-sm text-purple-600 mb-1">Total Faithbox</p>
              <p className="text-3xl font-bold text-purple-700">
                {analytics.faithbox_collected + analytics.faithbox_pending}
              </p>
            </div>
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <p className="text-sm text-green-600 mb-1">Collected</p>
              <p className="text-3xl font-bold text-green-700">{analytics.faithbox_collected}</p>
            </div>
            <div className="text-center p-4 bg-yellow-50 rounded-lg">
              <p className="text-sm text-yellow-600 mb-1">Pending</p>
              <p className="text-3xl font-bold text-yellow-700">{analytics.faithbox_pending}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
