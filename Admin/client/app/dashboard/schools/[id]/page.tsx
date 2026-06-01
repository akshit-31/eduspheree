'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ArrowLeft,
  Building2,
  Database,
  CreditCard,
  Activity,
  Loader2,
  Users,
  BookOpen,
  GraduationCap,
  Download,
  RefreshCw,
} from 'lucide-react';
import { schoolAPI, School, ActivityLog, UsageStats } from '@/lib/api';
import { toast } from 'sonner';

export default function SchoolDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = React.use(params);
  const router = useRouter();
  const [school, setSchool] = useState<School | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [usageStats, setUsageStats] = useState<UsageStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExportingDb, setIsExportingDb] = useState(false);
  
  // Tenant Data States
  const [students, setStudents] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [fees, setFees] = useState<any>(null);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [isTenantDataLoading, setIsTenantDataLoading] = useState(false);

  // Export Modal States
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportType, setExportType] = useState('both');
  const [exportClassId, setExportClassId] = useState('all');
  useEffect(() => {
    fetchSchoolData();
  }, [unwrappedParams.id]);

  const fetchSchoolData = async () => {
    try {
      setIsLoading(true);
      // Fetch school data, gracefully handle failures for logs and stats
      const schoolData = await schoolAPI.getById(unwrappedParams.id);
      setSchool(schoolData);

      // Fetch secondary data in parallel (non-blocking)
      const [logs, stats] = await Promise.all([
        schoolAPI.getActivityLogs(unwrappedParams.id),
        schoolAPI.getUsageStats(unwrappedParams.id),
      ]);
      setActivityLogs(logs);
      setUsageStats(stats);
      
      // Load tenant data if school is active
      if (schoolData.deploymentStatus === 'ACTIVE' || schoolData.databaseUrl) {
        loadTenantData(unwrappedParams.id);
      }
    } catch (error) {
      toast.error('Failed to load school details');
      console.error('Failed to load school:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadTenantData = async (schoolId: string) => {
    setIsTenantDataLoading(true);
    try {
      const [studentsData, teachersData, classesData, feesData, attendanceData] = await Promise.all([
        schoolAPI.getStudents(schoolId).catch(() => []),
        schoolAPI.getTeachers(schoolId).catch(() => []),
        schoolAPI.getClasses(schoolId).catch(() => []),
        schoolAPI.getFees(schoolId).catch(() => ({ totalAmount: 0, paidAmount: 0, pendingAmount: 0 })),
        schoolAPI.getAttendance(schoolId).catch(() => []),
      ]);
      setStudents(studentsData);
      setTeachers(teachersData);
      setClasses(classesData);
      setFees(feesData);
      setAttendance(attendanceData);
    } catch (error) {
      console.error('Failed to load tenant data', error);
    } finally {
      setIsTenantDataLoading(false);
    }
  };

  const handleExportDetails = () => {
    if (!school) return;
    const lines = [
      `School Code,${school.code}`,
      `Name,${school.name}`,
      `Email,${school.email}`,
      `Phone,${school.phone || 'N/A'}`,
      `Address,${(school.address || 'N/A').replace(/,/g, ';')}`,
      `Status,${school.isActive ? 'Active' : 'Inactive'}`,
      `Deployment,${school.deploymentStatus}`,
      `Database,${school.databaseName || 'N/A'}`,
      `Created,${new Date(school.createdAt).toLocaleString()}`,
      `Updated,${new Date(school.updatedAt).toLocaleString()}`,
      '',
      'Usage Stats',
      `Students,${usageStats?.totalStudents || 0}`,
      `Teachers,${usageStats?.totalTeachers || 0}`,
      `Classes,${usageStats?.totalClasses || 0}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `school_${school.code}_details.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('School details exported');
  };

  const handleExportDatabase = async () => {
    if (!school) return;
    try {
      setIsExportingDb(true);
      setIsExportModalOpen(false);
      toast.info('Initiating database export...');
      await schoolAPI.exportDatabase(school.id, {
        type: exportType,
        classId: exportClassId === 'all' ? undefined : exportClassId,
      });
      toast.success('Database exported successfully');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to export database');
    } finally {
      setIsExportingDb(false);
    }
  };

  const handleEditSchool = () => {
    toast.info('Edit school functionality will be available in the next release.');
  };

  const getDeploymentBadge = (status: string) => {
    const badges: Record<string, { variant: any; text: string; className?: string }> = {
      ACTIVE: { variant: 'default', text: 'Active', className: 'bg-green-600' },
      PROVISIONING: { variant: 'secondary', text: 'Provisioning', className: 'bg-yellow-500 text-white animate-pulse' },
      DEPLOYING: { variant: 'secondary', text: 'Deploying', className: 'bg-blue-500 text-white animate-pulse' },
      SUSPENDED: { variant: 'destructive', text: 'Suspended' },
      TERMINATED: { variant: 'destructive', text: 'Terminated' },
      MAINTENANCE: { variant: 'outline', text: 'Maintenance' },
    };
    const badge = badges[status] || { variant: 'secondary', text: status };
    return <Badge variant={badge.variant} className={badge.className}>{badge.text}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          <p className="text-slate-600">Loading school details...</p>
        </div>
      </div>
    );
  }

  if (!school) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-slate-900">School not found</h2>
          <p className="mt-2 text-slate-600">The school you're looking for doesn't exist</p>
          <Link href="/dashboard/schools">
            <Button className="mt-4">Back to Schools</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/dashboard/schools">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-slate-900">{school.name}</h1>
            {getDeploymentBadge(school.deploymentStatus)}
          </div>
          <p className="mt-1 text-slate-600">School Code: <span className="font-mono font-semibold">{school.code}</span></p>
        </div>
        <div className="flex gap-2">

          <Button variant="outline" onClick={handleExportDetails}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button variant="outline" onClick={fetchSchoolData}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button variant="outline" onClick={handleEditSchool}>Edit School</Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-6 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="rounded-lg bg-blue-100 p-3">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-slate-600">Students</p>
                <p className="text-2xl font-bold text-slate-900">
                  {usageStats?.totalStudents || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="rounded-lg bg-green-100 p-3">
                <GraduationCap className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-slate-600">Teachers</p>
                <p className="text-2xl font-bold text-slate-900">
                  {usageStats?.totalTeachers || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="rounded-lg bg-purple-100 p-3">
                <BookOpen className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-slate-600">Classes</p>
                <p className="text-2xl font-bold text-slate-900">
                  {usageStats?.totalClasses || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="rounded-lg bg-orange-100 p-3">
                <Database className="h-6 w-6 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-slate-600">Storage</p>
                <p className="text-2xl font-bold text-slate-900">
                  {(usageStats?.storageUsed || 0).toFixed(1)} GB
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">
            <Building2 className="mr-2 h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="database">
            <Database className="mr-2 h-4 w-4" />
            Database
          </TabsTrigger>
          <TabsTrigger value="subscription">
            <CreditCard className="mr-2 h-4 w-4" />
            Subscription
          </TabsTrigger>
          <TabsTrigger value="activity">
            <Activity className="mr-2 h-4 w-4" />
            Activity
          </TabsTrigger>
        </TabsList>
        <div className="mt-4 flex gap-2">
          <TabsList className="bg-transparent">
            <TabsTrigger value="students" className="data-[state=active]:bg-blue-100 data-[state=active]:text-blue-700">
              Students ({students.length})
            </TabsTrigger>
            <TabsTrigger value="teachers" className="data-[state=active]:bg-blue-100 data-[state=active]:text-blue-700">
              Teachers ({teachers.length})
            </TabsTrigger>
            <TabsTrigger value="classes" className="data-[state=active]:bg-blue-100 data-[state=active]:text-blue-700">
              Classes ({classes.length})
            </TabsTrigger>
            <TabsTrigger value="fees" className="data-[state=active]:bg-blue-100 data-[state=active]:text-blue-700">
              Fees
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>School Information</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm text-slate-600">School Code</p>
                <p className="mt-1 font-mono font-medium">{school.code}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">School Name</p>
                <p className="mt-1 font-medium">{school.name}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">Email</p>
                <p className="mt-1 font-medium">{school.email}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">Phone</p>
                <p className="mt-1 font-medium">{school.phone || 'N/A'}</p>
              </div>
              <div className="md:col-span-2">
                <p className="text-sm text-slate-600">Address</p>
                <p className="mt-1 font-medium">{school.address || 'N/A'}</p>
              </div>

              <div>
                <p className="text-sm text-slate-600">Deployment Status</p>
                <div className="mt-1">{getDeploymentBadge(school.deploymentStatus)}</div>
              </div>
              <div>
                <p className="text-sm text-slate-600">Created At</p>
                <p className="mt-1 font-medium">
                  {new Date(school.createdAt).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600">Last Updated</p>
                <p className="mt-1 font-medium">
                  {new Date(school.updatedAt).toLocaleString()}
                </p>
              </div>
            </CardContent>
          </Card>


        </TabsContent>

        {/* Database Tab */}
        <TabsContent value="database" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div className="flex items-center justify-between w-full">
                <div>
                  <CardTitle>Database Details</CardTitle>
                  <CardDescription>Database connection and configuration</CardDescription>
                </div>
                <Button 
                  variant="outline" 
                  onClick={() => setIsExportModalOpen(true)}
                  disabled={isExportingDb}
                  className="text-orange-600 border-orange-200 hover:bg-orange-50 disabled:opacity-50"
                  title="Export database"
                >
                  {isExportingDb ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Database className="mr-2 h-4 w-4" />
                  )}
                  Backup DB
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm text-slate-600">Database Name</p>
                <p className="mt-1 font-mono text-sm">{school.databaseName || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">Deployment Status</p>
                <div className="mt-1">{getDeploymentBadge(school.deploymentStatus)}</div>
              </div>
              <div>
                <p className="text-sm text-slate-600">Database Host</p>
                <p className="mt-1 font-mono text-sm">{school.dbHost || 'Managed'}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">API Calls This Month</p>
                <p className="mt-1 font-medium">
                  {usageStats?.apiCallsThisMonth?.toLocaleString() || 0}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Subscription Tab */}
        <TabsContent value="subscription" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Subscription Details</CardTitle>
              <CardDescription>Current subscription plan and billing</CardDescription>
            </CardHeader>
            <CardContent>
              {school.subscription ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-sm text-slate-600">Plan</p>
                    <p className="mt-1 font-medium">
                      {school.subscription.plan?.name || school.subscription.planType || 'N/A'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Status</p>
                    <Badge className="mt-1">{school.subscription.status}</Badge>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Billing Cycle</p>
                    <p className="mt-1 font-medium">{school.subscription.billingCycle}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Amount</p>
                    <p className="mt-1 font-medium">
                      ₹{(school.subscription.amount ?? school.subscription.pricePerMonth ?? 0).toFixed(2)}
                    </p>
                  </div>
                  {school.subscription.maxStudents && (
                    <div>
                      <p className="text-sm text-slate-600">Max Students</p>
                      <p className="mt-1 font-medium">{school.subscription.maxStudents}</p>
                    </div>
                  )}
                  {school.subscription.maxTeachers && (
                    <div>
                      <p className="text-sm text-slate-600">Max Teachers</p>
                      <p className="mt-1 font-medium">{school.subscription.maxTeachers}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-slate-600">Start Date</p>
                    <p className="mt-1 font-medium">
                      {new Date(school.subscription.startDate).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">End Date</p>
                    <p className="mt-1 font-medium">
                      {new Date(school.subscription.endDate).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-slate-500">No active subscription</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Activity Tab */}
        <TabsContent value="activity" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Activity Log</CardTitle>
              <CardDescription>Recent actions and changes</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Performed By</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activityLogs.length > 0 ? (
                    activityLogs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="font-medium">{log.action}</TableCell>
                        <TableCell>{log.description}</TableCell>
                        <TableCell>{log.performedBy}</TableCell>
                        <TableCell>
                          {new Date(log.createdAt).toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-slate-500">
                        No activity logs available
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Tenant Data Tabs */}
        <TabsContent value="students" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Students Directory</CardTitle>
              <CardDescription>Live data from school database</CardDescription>
            </CardHeader>
            <CardContent>
              {isTenantDataLoading ? (
                <div className="flex justify-center p-6"><Loader2 className="h-6 w-6 animate-spin text-blue-600" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Admission No</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.slice(0, 100).map((student) => (
                      <TableRow key={student.id}>
                        <TableCell>{student.admissionNumber}</TableCell>
                        <TableCell>{student.firstName} {student.lastName}</TableCell>
                        <TableCell>{student.className} - {student.sectionName}</TableCell>
                        <TableCell><Badge variant="outline">{student.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                    {students.length === 0 && (
                      <TableRow><TableCell colSpan={4} className="text-center">No students found</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="teachers" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Teachers Directory</CardTitle>
              <CardDescription>Live data from school database</CardDescription>
            </CardHeader>
            <CardContent>
              {isTenantDataLoading ? (
                <div className="flex justify-center p-6"><Loader2 className="h-6 w-6 animate-spin text-blue-600" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Qualification</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {teachers.map((teacher) => (
                      <TableRow key={teacher.id}>
                        <TableCell>{teacher.employeeId}</TableCell>
                        <TableCell>{teacher.firstName} {teacher.lastName}</TableCell>
                        <TableCell>{teacher.qualification}</TableCell>
                        <TableCell><Badge variant="outline">{teacher.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                    {teachers.length === 0 && (
                      <TableRow><TableCell colSpan={4} className="text-center">No teachers found</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="classes" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Classes Overview</CardTitle>
              <CardDescription>Live data from school database</CardDescription>
            </CardHeader>
            <CardContent>
              {isTenantDataLoading ? (
                <div className="flex justify-center p-6"><Loader2 className="h-6 w-6 animate-spin text-blue-600" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Class</TableHead>
                      <TableHead>Sections</TableHead>
                      <TableHead>Students</TableHead>
                      <TableHead>Order</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {classes.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell>{c.sectionCount}</TableCell>
                        <TableCell>{c.studentCount}</TableCell>
                        <TableCell>{c.numericValue}</TableCell>
                      </TableRow>
                    ))}
                    {classes.length === 0 && (
                      <TableRow><TableCell colSpan={4} className="text-center">No classes found</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fees" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Fees Summary</CardTitle>
              <CardDescription>Live data from school database</CardDescription>
            </CardHeader>
            <CardContent>
              {isTenantDataLoading ? (
                <div className="flex justify-center p-6"><Loader2 className="h-6 w-6 animate-spin text-blue-600" /></div>
              ) : fees ? (
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-lg border p-4">
                    <p className="text-sm text-slate-500">Total Fees</p>
                    <p className="text-2xl font-bold">₹{Number(fees.totalAmount || 0).toLocaleString()}</p>
                  </div>
                  <div className="rounded-lg border p-4 border-green-200 bg-green-50">
                    <p className="text-sm text-green-700">Collected</p>
                    <p className="text-2xl font-bold text-green-700">₹{Number(fees.paidAmount || 0).toLocaleString()}</p>
                  </div>
                  <div className="rounded-lg border p-4 border-orange-200 bg-orange-50">
                    <p className="text-sm text-orange-700">Pending</p>
                    <p className="text-2xl font-bold text-orange-700">₹{Number(fees.pendingAmount || 0).toLocaleString()}</p>
                  </div>
                </div>
              ) : (
                <p className="text-center text-slate-500">No fee data available</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Export Filter Modal (Outside Tabs so it can be triggered from anywhere) */}
      <Dialog open={isExportModalOpen} onOpenChange={setIsExportModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Export Database</DialogTitle>
            <DialogDescription>
              Filter the data you want to export to Excel.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="export-type">Data to Export</Label>
              <Select value={exportType} onValueChange={setExportType}>
                <SelectTrigger id="export-type">
                  <SelectValue placeholder="Select what to export" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="both">Both Students and Teachers</SelectItem>
                  <SelectItem value="students">Students Only</SelectItem>
                  <SelectItem value="teachers">Teachers Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {exportType !== 'teachers' && (
              <div className="grid gap-2">
                <Label htmlFor="export-class">Class Filter</Label>
                <Select value={exportClassId} onValueChange={setExportClassId}>
                  <SelectTrigger id="export-class">
                    <SelectValue placeholder="Select a class" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsExportModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleExportDatabase} disabled={isExportingDb}>
              {isExportingDb && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Download Excel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
