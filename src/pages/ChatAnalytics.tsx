import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  BarChart3, 
  TrendingUp, 
  Clock, 
  Database, 
  MessageSquare, 
  Zap,
  Users,
  RefreshCw,
  Calendar,
  Download,
  Target,
  Activity,
  AlertCircle,
  CheckCircle2,
  Filter,
  Eye,
  TrendingDown,
  BarChart2,
  PieChart as PieChartIcon,
  LineChart as LineChartIcon
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { MainLayout } from '@/components/layout/MainLayout';
import { useLanguageStore } from '@/stores/languageStore';
import { useAuthStore } from '@/stores/authStore';
import { supabase } from '@/integrations/supabase/client';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  Legend
} from 'recharts';

interface AnalyticsData {
  total_queries: number;
  cache_hits: number;
  faq_matches: number;
  avg_latency: number;
  min_latency: number;
  max_latency: number;
  avg_confidence: number;
  avg_sources: number;
  unique_users: number;
  queries_by_mode: { mode: string; count: number }[];
  queries_over_time: { date: string; count: number }[];
  queries_by_hour: { hour: number; count: number }[];
  queries_by_user: { user_id: string; user_name: string; count: number }[];
  latency_distribution: { range: string; count: number }[];
  confidence_distribution: { range: string; count: number }[];
  queries_by_route: { route: string; count: number }[];
  top_queries: { query: string; count: number; avg_latency?: number; avg_confidence?: number }[];
  period_comparison?: {
    total_queries_change: number;
    cache_hits_change: number;
    avg_latency_change: number;
    avg_confidence_change: number;
  };
}

const COLORS = ['hsl(var(--primary))', 'hsl(var(--secondary))', '#14B8A6', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

export default function ChatAnalytics() {
  const { language } = useLanguageStore();
  const { user } = useAuthStore();
  const isRTL = language === 'ar';
  
  const [isLoading, setIsLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('7d');
  const [selectedUserId, setSelectedUserId] = useState<string>('all');
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [userList, setUserList] = useState<{ id: string; name: string }[]>([]);
  const [selectedQuery, setSelectedQuery] = useState<{ query: string; count: number; avg_latency?: number; avg_confidence?: number } | null>(null);

  const t = (ar: string, en: string) => isRTL ? ar : en;

  useEffect(() => {
    loadUsers();
    loadAnalytics();
  }, [timeRange, user, selectedUserId]);

  const loadUsers = async () => {
    try {
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('user_id, full_name, full_name_ar');
      
      if (error) {
        console.error('Error loading users:', error);
        return;
      }
      
      if (profiles) {
        setUserList(profiles.map(p => ({
          id: p.user_id,
          name: isRTL ? (p.full_name_ar || p.full_name) : p.full_name
        })));
      }
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const loadAnalytics = async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      // Get date range
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      const previousStartDate = new Date();
      previousStartDate.setDate(previousStartDate.getDate() - (days * 2));

      // Build query
      let query = supabase
        .from('chat_analytics')
        .select('*')
        .gte('created_at', startDate.toISOString())
        .order('created_at', { ascending: false });

      if (selectedUserId !== 'all') {
        query = query.eq('user_id', selectedUserId);
      }

      const { data: analyticsData, error } = await query;

      if (error) throw error;

      // Fetch user profiles separately
      const userIds = [...new Set(analyticsData?.map(a => a.user_id).filter(Boolean))];
      const { data: profilesData } = userIds.length > 0
        ? await supabase
            .from('profiles')
            .select('user_id, full_name, full_name_ar')
            .in('user_id', userIds)
        : { data: [] };

      const profilesMap = new Map(
        profilesData?.map(p => [p.user_id, { full_name: p.full_name, full_name_ar: p.full_name_ar }]) || []
      );

      // Add profiles to analytics data
      const analyticsDataWithProfiles = analyticsData?.map(item => ({
        ...item,
        profiles: profilesMap.get(item.user_id) || null
      }));

      // Get previous period data for comparison
      let previousQuery = supabase
        .from('chat_analytics')
        .select('*')
        .gte('created_at', previousStartDate.toISOString())
        .lt('created_at', startDate.toISOString());

      if (selectedUserId !== 'all') {
        previousQuery = previousQuery.eq('user_id', selectedUserId);
      }

      const { data: previousData } = await previousQuery;

      // Use analyticsDataWithProfiles for processing
      const dataToProcess = analyticsDataWithProfiles || analyticsData || [];

      // Process data
      const total_queries = dataToProcess?.length || 0;
      const cache_hits = dataToProcess?.filter(a => a.cache_hit).length || 0;
      const faq_matches = dataToProcess?.filter(a => a.faq_match).length || 0;
      
      const latencies = dataToProcess?.map(a => a.latency_ms || 0).filter(l => l > 0) || [];
      const avg_latency = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;
      const min_latency = latencies.length ? Math.min(...latencies) : 0;
      const max_latency = latencies.length ? Math.max(...latencies) : 0;

      const confidences = dataToProcess?.map(a => a.confidence || 0).filter(c => c > 0) || [];
      const avg_confidence = confidences.length ? Math.round((confidences.reduce((a, b) => a + b, 0) / confidences.length) * 100) / 100 : 0;

      const sources = dataToProcess?.map(a => a.sources_count || 0).filter(s => s > 0) || [];
      const avg_sources = sources.length ? Math.round((sources.reduce((a, b) => a + b, 0) / sources.length) * 100) / 100 : 0;

      const uniqueUserIds = new Set(dataToProcess?.map(a => a.user_id).filter(Boolean));
      const unique_users = uniqueUserIds.size;

      // Group by mode
      const modeGroups = dataToProcess?.reduce((acc, a) => {
        const mode = a.response_mode || 'rag';
        acc[mode] = (acc[mode] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};

      const queries_by_mode = Object.entries(modeGroups).map(([mode, count]) => ({
        mode: mode === 'faq' ? t('أسئلة شائعة', 'FAQ') : 
              mode === 'rag' ? t('بحث', 'RAG') : 
              mode === 'agentic' ? t('وكيلي', 'Agentic') :
              mode === 'fast' ? t('سريع', 'Fast') : mode,
        count: count as number
      }));

      // Group by date
      const dateGroups = dataToProcess?.reduce((acc, a) => {
        const date = new Date(a.created_at).toLocaleDateString();
        acc[date] = (acc[date] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};

      const queries_over_time = Object.entries(dateGroups)
        .map(([date, count]) => ({ date, count: count as number }))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      // Group by hour
      const hourGroups = dataToProcess?.reduce((acc, a) => {
        const hour = new Date(a.created_at).getHours();
        acc[hour] = (acc[hour] || 0) + 1;
        return acc;
      }, {} as Record<number, number>) || {};

      const queries_by_hour = Array.from({ length: 24 }, (_, i) => ({
        hour: i,
        count: hourGroups[i] || 0
      }));

      // Group by user
      const userGroups = dataToProcess?.reduce((acc, a) => {
        if (!a.user_id) return acc;
        const profile: any = a.profiles;
        const userName = isRTL 
          ? (profile?.full_name_ar || profile?.full_name || 'مستخدم غير معروف')
          : (profile?.full_name || 'Unknown User');
        
        if (!acc[a.user_id]) {
          acc[a.user_id] = { user_id: a.user_id, user_name: userName, count: 0 };
        }
        acc[a.user_id].count++;
        return acc;
      }, {} as Record<string, { user_id: string; user_name: string; count: number }>) || {};

      const queries_by_user = Object.values(userGroups)
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      // Latency distribution
      const latencyRanges = [
        { min: 0, max: 500, label: t('سريع جداً (<500ms)', 'Very Fast (<500ms)') },
        { min: 500, max: 1000, label: t('سريع (500-1000ms)', 'Fast (500-1000ms)') },
        { min: 1000, max: 2000, label: t('متوسط (1-2s)', 'Medium (1-2s)') },
        { min: 2000, max: 5000, label: t('بطيء (2-5s)', 'Slow (2-5s)') },
        { min: 5000, max: Infinity, label: t('بطيء جداً (>5s)', 'Very Slow (>5s)') }
      ];

      const latency_distribution = latencyRanges.map(range => ({
        range: range.label,
        count: latencies.filter(l => l >= range.min && l < range.max).length
      }));

      // Confidence distribution
      const confidenceRanges = [
        { min: 0, max: 0.5, label: t('منخفضة (<50%)', 'Low (<50%)') },
        { min: 0.5, max: 0.7, label: t('متوسطة (50-70%)', 'Medium (50-70%)') },
        { min: 0.7, max: 0.9, label: t('جيدة (70-90%)', 'Good (70-90%)') },
        { min: 0.9, max: 1, label: t('ممتازة (>90%)', 'Excellent (>90%)') }
      ];

      const confidence_distribution = confidenceRanges.map(range => ({
        range: range.label,
        count: confidences.filter(c => c >= range.min && c < range.max).length
      }));

      // Group by route
      const routeGroups = dataToProcess?.reduce((acc, a) => {
        const route = a.route_type || t('غير محدد', 'Not Specified');
        acc[route] = (acc[route] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};

      const queries_by_route = Object.entries(routeGroups)
        .map(([route, count]) => ({ route, count: count as number }))
        .sort((a, b) => b.count - a.count);

      // Top queries with additional stats
      const queryGroups = dataToProcess?.reduce((acc, a) => {
        const query = a.query_text?.slice(0, 80) || 'Unknown';
        if (!acc[query]) {
          acc[query] = { query, count: 0, latencies: [] as number[], confidences: [] as number[] };
        }
        acc[query].count++;
        if (a.latency_ms) acc[query].latencies.push(a.latency_ms);
        if (a.confidence) acc[query].confidences.push(a.confidence);
        return acc;
      }, {} as Record<string, { query: string; count: number; latencies: number[]; confidences: number[] }>) || {};

      const top_queries = Object.values(queryGroups)
        .map(q => ({
          query: q.query,
          count: q.count,
          avg_latency: q.latencies.length ? Math.round(q.latencies.reduce((a, b) => a + b, 0) / q.latencies.length) : undefined,
          avg_confidence: q.confidences.length ? Math.round((q.confidences.reduce((a, b) => a + b, 0) / q.confidences.length) * 100) / 100 : undefined
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      // Period comparison
      const prevTotal = previousData?.length || 0;
      const prevCacheHits = previousData?.filter(a => a.cache_hit).length || 0;
      const prevLatencies = previousData?.map(a => a.latency_ms || 0).filter(l => l > 0) || [];
      const prevAvgLatency = prevLatencies.length ? prevLatencies.reduce((a, b) => a + b, 0) / prevLatencies.length : 0;
      const prevConfidences = previousData?.map(a => a.confidence || 0).filter(c => c > 0) || [];
      const prevAvgConfidence = prevConfidences.length ? prevConfidences.reduce((a, b) => a + b, 0) / prevConfidences.length : 0;

      const period_comparison = prevTotal > 0 ? {
        total_queries_change: total_queries > 0 ? ((total_queries - prevTotal) / prevTotal) * 100 : 0,
        cache_hits_change: prevCacheHits > 0 ? (((cache_hits / total_queries) - (prevCacheHits / prevTotal)) * 100) : 0,
        avg_latency_change: prevAvgLatency > 0 ? ((avg_latency - prevAvgLatency) / prevAvgLatency) * 100 : 0,
        avg_confidence_change: prevAvgConfidence > 0 ? ((avg_confidence - prevAvgConfidence) / prevAvgConfidence) * 100 : 0
      } : undefined;

      setAnalytics({
        total_queries,
        cache_hits,
        faq_matches,
        avg_latency,
        min_latency,
        max_latency,
        avg_confidence,
        avg_sources,
        unique_users,
        queries_by_mode,
        queries_over_time,
        queries_by_hour,
        queries_by_user,
        latency_distribution,
        confidence_distribution,
        queries_by_route,
        top_queries,
        period_comparison
      });
    } catch (error) {
      console.error('Error loading analytics:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const exportData = () => {
    if (!analytics) return;
    
    const data = {
      period: timeRange,
      generated_at: new Date().toISOString(),
      ...analytics
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat-analytics-${timeRange}-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const StatCard = ({ 
    title, 
    value, 
    icon: Icon, 
    trend, 
    color,
    subtitle
  }: { 
    title: string; 
    value: string | number; 
    icon: any; 
    trend?: number;
    color: string;
    subtitle?: string;
  }) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="relative overflow-hidden hover:shadow-lg transition-shadow">
        <div className={`absolute inset-0 bg-gradient-to-br ${color} opacity-5`} />
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {title}
          </CardTitle>
          <Icon className={`h-4 w-4 ${color.includes('primary') ? 'text-primary' : color.includes('emerald') ? 'text-emerald-500' : color.includes('amber') ? 'text-amber-500' : 'text-muted-foreground'}`} />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{value}</div>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
          )}
          {trend !== undefined && trend !== 0 && (
            <div className={`flex items-center gap-1 text-xs mt-2 ${trend >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
              {trend >= 0 ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              {Math.abs(trend).toFixed(1)}% {t('من الفترة السابقة', 'from last period')}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );

  if (isLoading && !analytics) {
    return (
      <MainLayout>
        <div className="container mx-auto py-6 px-4 flex items-center justify-center min-h-[60vh]">
          <div className="flex flex-col items-center gap-4">
            <RefreshCw className="h-8 w-8 animate-spin text-primary" />
            <p className="text-muted-foreground">{t('جاري تحميل البيانات...', 'Loading analytics...')}</p>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="container mx-auto py-6 px-4 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              <BarChart3 className="h-7 w-7" />
              {t('تحليلات المحادثات', 'Chat Analytics')}
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              {t('إحصائيات شاملة لاستخدام نظام URAG', 'Comprehensive URAG system usage statistics')}
            </p>
          </div>
          
          <div className="flex items-center gap-3 flex-wrap">
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger className="w-40">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('جميع المستخدمين', 'All Users')}</SelectItem>
                {userList.map(u => (
                  <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="w-32">
                <Calendar className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7d">{t('7 أيام', '7 days')}</SelectItem>
                <SelectItem value="30d">{t('30 يوم', '30 days')}</SelectItem>
                <SelectItem value="90d">{t('90 يوم', '90 days')}</SelectItem>
              </SelectContent>
            </Select>
            
            <Button variant="outline" size="icon" onClick={loadAnalytics} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>

            <Button variant="outline" onClick={exportData} disabled={!analytics}>
              <Download className="h-4 w-4 mr-2" />
              {t('تصدير', 'Export')}
            </Button>
          </div>
        </div>

        {/* Main Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title={t('إجمالي الاستعلامات', 'Total Queries')}
            value={analytics?.total_queries || 0}
            icon={MessageSquare}
            color="from-primary to-primary/50"
            trend={analytics?.period_comparison?.total_queries_change}
          />
          <StatCard
            title={t('المستخدمون النشطون', 'Active Users')}
            value={analytics?.unique_users || 0}
            icon={Users}
            color="from-blue-500 to-blue-500/50"
            subtitle={t('مستخدم فريد', 'unique users')}
          />
          <StatCard
            title={t('نتائج من الذاكرة المؤقتة', 'Cache Hits')}
            value={`${analytics?.cache_hits || 0}`}
            icon={Database}
            color="from-emerald-500 to-emerald-500/50"
            subtitle={`${analytics?.total_queries ? Math.round((analytics.cache_hits / analytics.total_queries) * 100) : 0}% ${t('من الإجمالي', 'of total')}`}
            trend={analytics?.period_comparison?.cache_hits_change}
          />
          <StatCard
            title={t('مطابقات الأسئلة الشائعة', 'FAQ Matches')}
            value={analytics?.faq_matches || 0}
            icon={Zap}
            color="from-amber-500 to-amber-500/50"
            subtitle={`${analytics?.total_queries ? Math.round((analytics.faq_matches / analytics.total_queries) * 100) : 0}% ${t('من الإجمالي', 'of total')}`}
          />
        </div>

        {/* Performance Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title={t('متوسط وقت الاستجابة', 'Avg Response Time')}
            value={`${analytics?.avg_latency || 0}ms`}
            icon={Clock}
            color="from-purple-500 to-purple-500/50"
            subtitle={analytics?.min_latency && analytics?.max_latency 
              ? `${analytics.min_latency}ms - ${analytics.max_latency}ms`
              : undefined}
            trend={analytics?.period_comparison?.avg_latency_change ? -analytics.period_comparison.avg_latency_change : undefined}
          />
          <StatCard
            title={t('متوسط الثقة', 'Avg Confidence')}
            value={analytics?.avg_confidence ? `${(analytics.avg_confidence * 100).toFixed(1)}%` : 'N/A'}
            icon={Target}
            color="from-green-500 to-green-500/50"
            trend={analytics?.period_comparison?.avg_confidence_change}
          />
          <StatCard
            title={t('متوسط المصادر', 'Avg Sources')}
            value={analytics?.avg_sources?.toFixed(1) || '0'}
            icon={Activity}
            color="from-indigo-500 to-indigo-500/50"
          />
          <StatCard
            title={t('نسبة النجاح', 'Success Rate')}
            value={analytics?.avg_confidence ? `${(analytics.avg_confidence * 100).toFixed(0)}%` : 'N/A'}
            icon={analytics?.avg_confidence && analytics.avg_confidence > 0.7 ? CheckCircle2 : AlertCircle}
            color={analytics?.avg_confidence && analytics.avg_confidence > 0.7 ? "from-green-500 to-green-500/50" : "from-orange-500 to-orange-500/50"}
          />
        </div>

        {/* Tabs for different views */}
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-4 lg:grid-cols-6">
            <TabsTrigger value="overview">
              <BarChart3 className="h-4 w-4 mr-2" />
              {t('نظرة عامة', 'Overview')}
            </TabsTrigger>
            <TabsTrigger value="performance">
              <Activity className="h-4 w-4 mr-2" />
              {t('الأداء', 'Performance')}
            </TabsTrigger>
            <TabsTrigger value="users">
              <Users className="h-4 w-4 mr-2" />
              {t('المستخدمون', 'Users')}
            </TabsTrigger>
            <TabsTrigger value="queries">
              <MessageSquare className="h-4 w-4 mr-2" />
              {t('الاستعلامات', 'Queries')}
            </TabsTrigger>
            <TabsTrigger value="distribution">
              <PieChartIcon className="h-4 w-4 mr-2" />
              {t('التوزيع', 'Distribution')}
            </TabsTrigger>
            <TabsTrigger value="timeline">
              <LineChartIcon className="h-4 w-4 mr-2" />
              {t('الزمني', 'Timeline')}
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6 mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Queries Over Time */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <LineChartIcon className="h-5 w-5" />
                    {t('الاستعلامات عبر الزمن', 'Queries Over Time')}
                  </CardTitle>
                  <CardDescription>
                    {t('عدد الاستعلامات حسب التاريخ', 'Number of queries by date')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics?.queries_over_time || []}>
                        <defs>
                          <linearGradient id="colorQueries" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis dataKey="date" className="text-xs" />
                        <YAxis className="text-xs" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--background))', 
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '6px'
                          }} 
                        />
                        <Area 
                          type="monotone" 
                          dataKey="count" 
                          stroke="hsl(var(--primary))" 
                          fillOpacity={1}
                          fill="url(#colorQueries)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Queries by Mode */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <PieChartIcon className="h-5 w-5" />
                    {t('الاستعلامات حسب النوع', 'Queries by Mode')}
                  </CardTitle>
                  <CardDescription>
                    {t('توزيع الاستعلامات حسب طريقة المعالجة', 'Distribution of queries by processing mode')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-80 flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics?.queries_by_mode || []}
                          dataKey="count"
                          nameKey="mode"
                          cx="50%"
                          cy="50%"
                          outerRadius={100}
                          label={({ mode, percent }) => `${mode}: ${(percent * 100).toFixed(0)}%`}
                        >
                          {analytics?.queries_by_mode?.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Route Types */}
            {analytics?.queries_by_route && analytics.queries_by_route.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>{t('الاستعلامات حسب نوع التوجيه', 'Queries by Route Type')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.queries_by_route} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis type="number" className="text-xs" />
                        <YAxis dataKey="route" type="category" width={120} className="text-xs" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--background))', 
                            border: '1px solid hsl(var(--border))' 
                          }} 
                        />
                        <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Performance Tab */}
          <TabsContent value="performance" className="space-y-6 mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Latency Distribution */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    {t('توزيع وقت الاستجابة', 'Latency Distribution')}
                  </CardTitle>
                  <CardDescription>
                    {t('توزيع الاستعلامات حسب وقت الاستجابة', 'Distribution of queries by response time')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics?.latency_distribution || []}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis dataKey="range" className="text-xs" angle={-45} textAnchor="end" height={80} />
                        <YAxis className="text-xs" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--background))', 
                            border: '1px solid hsl(var(--border))' 
                          }} 
                        />
                        <Bar dataKey="count" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Confidence Distribution */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5" />
                    {t('توزيع الثقة', 'Confidence Distribution')}
                  </CardTitle>
                  <CardDescription>
                    {t('توزيع الاستعلامات حسب مستوى الثقة', 'Distribution of queries by confidence level')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics?.confidence_distribution || []}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis dataKey="range" className="text-xs" />
                        <YAxis className="text-xs" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--background))', 
                            border: '1px solid hsl(var(--border))' 
                          }} 
                        />
                        <Bar dataKey="count" fill="#14B8A6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-6 mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  {t('أكثر المستخدمين نشاطاً', 'Most Active Users')}
                </CardTitle>
                <CardDescription>
                  {t('المستخدمون مع أكبر عدد من الاستعلامات', 'Users with the most queries')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analytics?.queries_by_user?.map((user, i) => (
                    <div key={user.user_id} className="flex items-center gap-4 p-4 rounded-lg border hover:bg-accent transition-colors">
                      <Badge variant="outline" className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold">
                        {i + 1}
                      </Badge>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{user.user_name}</p>
                        <Progress 
                          value={(user.count / (analytics.queries_by_user[0]?.count || 1)) * 100} 
                          className="h-2 mt-2"
                        />
                      </div>
                      <Badge variant="secondary" className="text-base px-3 py-1">
                        {user.count} {t('استعلام', 'queries')}
                      </Badge>
                    </div>
                  ))}
                  {(!analytics?.queries_by_user?.length) && (
                    <p className="text-center text-muted-foreground py-8">
                      {t('لا توجد بيانات متاحة', 'No data available')}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Queries Tab */}
          <TabsContent value="queries" className="space-y-6 mt-6">
            <Card>
              <CardHeader>
                <CardTitle>{t('أكثر الاستعلامات شيوعاً', 'Most Common Queries')}</CardTitle>
                <CardDescription>
                  {t('الأسئلة الأكثر تكراراً من المستخدمين مع إحصائيات الأداء', 'Most frequently asked questions with performance statistics')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analytics?.top_queries?.map((query, i) => (
                    <Dialog key={i}>
                      <DialogTrigger asChild>
                        <div 
                          className="flex items-center gap-4 p-4 rounded-lg border hover:bg-accent transition-colors cursor-pointer"
                          onClick={() => setSelectedQuery(query)}
                        >
                          <Badge variant="outline" className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0">
                            {i + 1}
                          </Badge>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium line-clamp-2">{query.query}</p>
                            <Progress 
                              value={(query.count / (analytics.top_queries[0]?.count || 1)) * 100} 
                              className="h-2 mt-2"
                            />
                            <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                              {query.avg_latency && (
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {query.avg_latency}ms
                                </span>
                              )}
                              {query.avg_confidence && (
                                <span className="flex items-center gap-1">
                                  <Target className="h-3 w-3" />
                                  {(query.avg_confidence * 100).toFixed(1)}%
                                </span>
                              )}
                            </div>
                          </div>
                          <Badge variant="secondary" className="text-base px-3 py-1 shrink-0">
                            {query.count}
                          </Badge>
                          <Button variant="ghost" size="icon">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl">
                        <DialogHeader>
                          <DialogTitle>{t('تفاصيل الاستعلام', 'Query Details')}</DialogTitle>
                          <DialogDescription>
                            {t('معلومات مفصلة عن الاستعلام', 'Detailed information about the query')}
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 mt-4">
                          <div>
                            <p className="text-sm font-medium text-muted-foreground mb-2">
                              {t('النص الكامل', 'Full Text')}
                            </p>
                            <p className="text-sm p-3 bg-muted rounded-md">{query.query}</p>
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">
                                {t('عدد التكرارات', 'Occurrences')}
                              </p>
                              <p className="text-2xl font-bold">{query.count}</p>
                            </div>
                            {query.avg_latency && (
                              <div>
                                <p className="text-sm font-medium text-muted-foreground mb-1">
                                  {t('متوسط وقت الاستجابة', 'Avg Response Time')}
                                </p>
                                <p className="text-2xl font-bold">{query.avg_latency}ms</p>
                              </div>
                            )}
                            {query.avg_confidence && (
                              <div>
                                <p className="text-sm font-medium text-muted-foreground mb-1">
                                  {t('متوسط الثقة', 'Avg Confidence')}
                                </p>
                                <p className="text-2xl font-bold">{(query.avg_confidence * 100).toFixed(1)}%</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  ))}
                  {(!analytics?.top_queries?.length) && (
                    <p className="text-center text-muted-foreground py-8">
                      {t('لا توجد بيانات متاحة', 'No data available')}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Distribution Tab */}
          <TabsContent value="distribution" className="space-y-6 mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Queries by Mode Pie */}
              <Card>
                <CardHeader>
                  <CardTitle>{t('الاستعلامات حسب النوع', 'Queries by Mode')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics?.queries_by_mode || []}
                          dataKey="count"
                          nameKey="mode"
                          cx="50%"
                          cy="50%"
                          outerRadius={100}
                          label
                        >
                          {analytics?.queries_by_mode?.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Route Types Bar */}
              {analytics?.queries_by_route && analytics.queries_by_route.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t('الاستعلامات حسب نوع التوجيه', 'Queries by Route Type')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.queries_by_route}>
                          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                          <XAxis dataKey="route" className="text-xs" angle={-45} textAnchor="end" height={80} />
                          <YAxis className="text-xs" />
                          <Tooltip />
                          <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          {/* Timeline Tab */}
          <TabsContent value="timeline" className="space-y-6 mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Queries by Hour */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    {t('الاستعلامات حسب الساعة', 'Queries by Hour')}
                  </CardTitle>
                  <CardDescription>
                    {t('توزيع الاستعلامات على مدار اليوم (24 ساعة)', 'Distribution of queries throughout the day (24 hours)')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics?.queries_by_hour || []}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis 
                          dataKey="hour" 
                          className="text-xs"
                          label={{ value: t('الساعة', 'Hour'), position: 'insideBottom', offset: -5 }}
                        />
                        <YAxis className="text-xs" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--background))', 
                            border: '1px solid hsl(var(--border))' 
                          }}
                          labelFormatter={(value) => `${value}:00`}
                        />
                        <Bar dataKey="count" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Queries Over Time */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <LineChartIcon className="h-5 w-5" />
                    {t('الاتجاه الزمني', 'Time Trend')}
                  </CardTitle>
                  <CardDescription>
                    {t('تطور عدد الاستعلامات مع الوقت', 'Evolution of query count over time')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={analytics?.queries_over_time || []}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis dataKey="date" className="text-xs" />
                        <YAxis className="text-xs" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--background))', 
                            border: '1px solid hsl(var(--border))' 
                          }} 
                        />
                        <Line 
                          type="monotone" 
                          dataKey="count" 
                          stroke="hsl(var(--primary))" 
                          strokeWidth={3}
                          dot={{ fill: 'hsl(var(--primary))', r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
