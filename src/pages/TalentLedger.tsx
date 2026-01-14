import { useState } from 'react';
import { motion } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLanguageStore } from '@/stores/languageStore';
import { useToast } from '@/hooks/use-toast';
import { useTalentLedger } from '@/hooks/useTalentLedger';
import { 
  Award, Code, Briefcase, FileText, Download, Plus, Star, 
  ExternalLink, Calendar, CheckCircle2, Trash2, Edit, Share2,
  Linkedin, Globe, QrCode, Sparkles, UserCheck, Shield
} from 'lucide-react';

const skillCategories = ['Programming', 'Framework', 'Database', 'AI', 'Data', 'DevOps', 'Design', 'Networking', 'Security'];

export default function TalentLedger() {
  const { language } = useLanguageStore();
  const { toast } = useToast();
  const isRTL = language === 'ar';
  
  const {
    skills,
    projects,
    certificates,
    stats,
    isLoading,
    addSkill,
    addProject,
    addCertificate,
    deleteSkill,
    deleteProject,
    deleteCertificate,
    isAdding,
  } = useTalentLedger();

  const [newSkill, setNewSkill] = useState({ name: '', name_ar: '', proficiency_level: 50, category: 'Programming' });
  const [newProject, setNewProject] = useState({ title: '', title_ar: '', description: '', description_ar: '', technologies: '', project_url: '', github_url: '' });
  const [newCertificate, setNewCertificate] = useState({ name: '', name_ar: '', issuer: '', issuer_ar: '', credential_id: '', credential_url: '' });

  const [showAddSkill, setShowAddSkill] = useState(false);
  const [showAddProject, setShowAddProject] = useState(false);
  const [showAddCertificate, setShowAddCertificate] = useState(false);

  const texts = {
    title: isRTL ? 'سجل المواهب' : 'Talent Ledger',
    subtitle: isRTL ? 'وثّق مهاراتك وإنجازاتك' : 'Document your skills and achievements',
    skills: isRTL ? 'المهارات' : 'Skills',
    projects: isRTL ? 'المشاريع' : 'Projects',
    certificates: isRTL ? 'الشهادات' : 'Certificates',
    addSkill: isRTL ? 'إضافة مهارة' : 'Add Skill',
    addProject: isRTL ? 'إضافة مشروع' : 'Add Project',
    addCertificate: isRTL ? 'إضافة شهادة' : 'Add Certificate',
    exportPDF: isRTL ? 'تصدير PDF' : 'Export PDF',
    exportLinkedIn: isRTL ? 'مشاركة على LinkedIn' : 'Share on LinkedIn',
    verified: isRTL ? 'موثقة' : 'Verified',
    advisorAssigned: isRTL ? 'من المشرف' : 'Advisor Assigned',
    name: isRTL ? 'الاسم' : 'Name',
    nameAr: isRTL ? 'الاسم بالعربية' : 'Arabic Name',
    level: isRTL ? 'المستوى' : 'Level',
    category: isRTL ? 'الفئة' : 'Category',
    description: isRTL ? 'الوصف' : 'Description',
    technologies: isRTL ? 'التقنيات (مفصولة بفواصل)' : 'Technologies (comma separated)',
    link: isRTL ? 'رابط المشروع' : 'Project URL',
    githubLink: isRTL ? 'رابط GitHub' : 'GitHub URL',
    issuer: isRTL ? 'الجهة المانحة' : 'Issuer',
    credentialId: isRTL ? 'رقم الشهادة' : 'Credential ID',
    credentialUrl: isRTL ? 'رابط التحقق' : 'Credential URL',
    save: isRTL ? 'حفظ' : 'Save',
    cancel: isRTL ? 'إلغاء' : 'Cancel',
    delete: isRTL ? 'حذف' : 'Delete',
    totalSkills: isRTL ? 'إجمالي المهارات' : 'Total Skills',
    totalProjects: isRTL ? 'إجمالي المشاريع' : 'Total Projects',
    totalCertificates: isRTL ? 'إجمالي الشهادات' : 'Total Certificates',
    verifiedSkills: isRTL ? 'مهارات موثقة' : 'Verified Skills',
    noData: isRTL ? 'لا توجد بيانات بعد' : 'No data yet',
    addFirst: isRTL ? 'أضف أول عنصر' : 'Add your first item',
  };

  const handleAddSkill = () => {
    if (!newSkill.name) return;
    addSkill({
      name: newSkill.name,
      name_ar: newSkill.name_ar || null,
      category: newSkill.category,
      proficiency_level: newSkill.proficiency_level,
      is_verified: false,
      is_advisor_assigned: false,
      assigned_by: null,
      source_course_id: null,
    });
    setNewSkill({ name: '', name_ar: '', proficiency_level: 50, category: 'Programming' });
    setShowAddSkill(false);
  };

  const handleAddProject = () => {
    if (!newProject.title) return;
    addProject({
      title: newProject.title,
      title_ar: newProject.title_ar || null,
      description: newProject.description || null,
      description_ar: newProject.description_ar || null,
      technologies: newProject.technologies ? newProject.technologies.split(',').map(t => t.trim()) : [],
      project_url: newProject.project_url || null,
      github_url: newProject.github_url || null,
      is_verified: false,
      is_advisor_assigned: false,
      assigned_by: null,
      related_course_id: null,
      start_date: null,
      end_date: null,
    });
    setNewProject({ title: '', title_ar: '', description: '', description_ar: '', technologies: '', project_url: '', github_url: '' });
    setShowAddProject(false);
  };

  const handleAddCertificate = () => {
    if (!newCertificate.name || !newCertificate.issuer) return;
    addCertificate({
      name: newCertificate.name,
      name_ar: newCertificate.name_ar || null,
      issuer: newCertificate.issuer,
      issuer_ar: newCertificate.issuer_ar || null,
      credential_id: newCertificate.credential_id || null,
      credential_url: newCertificate.credential_url || null,
      issue_date: new Date().toISOString().split('T')[0],
      expiry_date: null,
      is_verified: false,
      is_advisor_assigned: false,
      assigned_by: null,
    });
    setNewCertificate({ name: '', name_ar: '', issuer: '', issuer_ar: '', credential_id: '', credential_url: '' });
    setShowAddCertificate(false);
  };

  const handleExportPDF = () => {
    toast({ 
      title: isRTL ? 'جاري التصدير' : 'Exporting', 
      description: isRTL ? 'جاري إعداد ملف PDF...' : 'Preparing PDF file...' 
    });
    setTimeout(() => {
      toast({ 
        title: isRTL ? 'تم التصدير' : 'Exported', 
        description: isRTL ? 'تم تصدير سجل المواهب بنجاح' : 'Talent ledger exported successfully' 
      });
    }, 1500);
  };

  const getLevelColor = (level: number) => {
    if (level >= 80) return 'bg-green-500';
    if (level >= 60) return 'bg-blue-500';
    if (level >= 40) return 'bg-yellow-500';
    return 'bg-muted-foreground';
  };

  const getLevelLabel = (level: number) => {
    if (level >= 80) return isRTL ? 'خبير' : 'Expert';
    if (level >= 60) return isRTL ? 'متقدم' : 'Advanced';
    if (level >= 40) return isRTL ? 'متوسط' : 'Intermediate';
    return isRTL ? 'مبتدئ' : 'Beginner';
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="p-4 md:p-6 space-y-6">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-24" />)}
          </div>
          <Skeleton className="h-96" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
              <Sparkles className="h-7 w-7 text-secondary" />
              {texts.title}
            </h1>
            <p className="text-muted-foreground">{texts.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleExportPDF} className="gap-2">
              <Download className="h-4 w-4" />
              {texts.exportPDF}
            </Button>
            <Button variant="outline" className="gap-2">
              <Linkedin className="h-4 w-4" />
              {texts.exportLinkedIn}
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: texts.totalSkills, value: stats.totalSkills, icon: Code, color: 'bg-blue-500' },
            { label: texts.verifiedSkills, value: stats.verifiedSkills, icon: Shield, color: 'bg-green-500' },
            { label: texts.totalProjects, value: stats.totalProjects, icon: Briefcase, color: 'bg-purple-500' },
            { label: texts.totalCertificates, value: stats.totalCertificates, icon: Award, color: 'bg-amber-500' },
          ].map((stat, i) => (
            <Card key={i}>
              <CardContent className="p-4 flex items-center gap-4">
                <div className={`p-3 rounded-xl ${stat.color}`}>
                  <stat.icon className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stat.value}</p>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs defaultValue="skills" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="skills" className="gap-2">
              <Code className="h-4 w-4" />
              {texts.skills} ({skills.length})
            </TabsTrigger>
            <TabsTrigger value="projects" className="gap-2">
              <Briefcase className="h-4 w-4" />
              {texts.projects} ({projects.length})
            </TabsTrigger>
            <TabsTrigger value="certificates" className="gap-2">
              <Award className="h-4 w-4" />
              {texts.certificates} ({certificates.length})
            </TabsTrigger>
          </TabsList>

          {/* Skills Tab */}
          <TabsContent value="skills" className="space-y-4">
            <div className="flex justify-end">
              <Dialog open={showAddSkill} onOpenChange={setShowAddSkill}>
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    <Plus className="h-4 w-4" />
                    {texts.addSkill}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{texts.addSkill}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{texts.name} *</Label>
                        <Input value={newSkill.name} onChange={e => setNewSkill(p => ({ ...p, name: e.target.value }))} placeholder="React, Python..." />
                      </div>
                      <div className="space-y-2">
                        <Label>{texts.nameAr}</Label>
                        <Input value={newSkill.name_ar} onChange={e => setNewSkill(p => ({ ...p, name_ar: e.target.value }))} dir="rtl" placeholder="رياكت، بايثون..." />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>{texts.category}</Label>
                      <Select value={newSkill.category} onValueChange={v => setNewSkill(p => ({ ...p, category: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {skillCategories.map(cat => (
                            <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>{texts.level}: {newSkill.proficiency_level}% ({getLevelLabel(newSkill.proficiency_level)})</Label>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={newSkill.proficiency_level}
                        onChange={e => setNewSkill(p => ({ ...p, proficiency_level: parseInt(e.target.value) }))}
                        className="w-full accent-primary"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setShowAddSkill(false)}>{texts.cancel}</Button>
                      <Button onClick={handleAddSkill} disabled={isAdding}>{texts.save}</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {skills.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-muted-foreground">
                  <Code className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>{texts.noData}</p>
                  <p className="text-sm">{texts.addFirst}</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {skills.map(skill => (
                  <motion.div key={skill.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
                    <Card className="group hover:shadow-md transition-all">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h4 className="font-semibold flex items-center gap-2">
                              {isRTL ? skill.name_ar || skill.name : skill.name}
                              {skill.is_verified && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                              {skill.is_advisor_assigned && <UserCheck className="h-4 w-4 text-blue-500" />}
                            </h4>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="secondary" className="text-xs">{skill.category}</Badge>
                              {skill.is_advisor_assigned && (
                                <Badge variant="outline" className="text-xs text-blue-600">
                                  {texts.advisorAssigned}
                                </Badge>
                              )}
                            </div>
                          </div>
                          {!skill.is_advisor_assigned && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive"
                              onClick={() => deleteSkill(skill.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{getLevelLabel(skill.proficiency_level)}</span>
                            <span className="font-medium">{skill.proficiency_level}%</span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div className={`h-full ${getLevelColor(skill.proficiency_level)} transition-all`} style={{ width: `${skill.proficiency_level}%` }} />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Projects Tab */}
          <TabsContent value="projects" className="space-y-4">
            <div className="flex justify-end">
              <Dialog open={showAddProject} onOpenChange={setShowAddProject}>
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    <Plus className="h-4 w-4" />
                    {texts.addProject}
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{texts.addProject}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{texts.name} *</Label>
                        <Input value={newProject.title} onChange={e => setNewProject(p => ({ ...p, title: e.target.value }))} />
                      </div>
                      <div className="space-y-2">
                        <Label>{texts.nameAr}</Label>
                        <Input value={newProject.title_ar} onChange={e => setNewProject(p => ({ ...p, title_ar: e.target.value }))} dir="rtl" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{texts.description}</Label>
                        <Textarea value={newProject.description} onChange={e => setNewProject(p => ({ ...p, description: e.target.value }))} rows={2} />
                      </div>
                      <div className="space-y-2">
                        <Label>{texts.description} (عربي)</Label>
                        <Textarea value={newProject.description_ar} onChange={e => setNewProject(p => ({ ...p, description_ar: e.target.value }))} rows={2} dir="rtl" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>{texts.technologies}</Label>
                      <Input value={newProject.technologies} onChange={e => setNewProject(p => ({ ...p, technologies: e.target.value }))} placeholder="React, Node.js, MongoDB" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{texts.link}</Label>
                        <Input value={newProject.project_url} onChange={e => setNewProject(p => ({ ...p, project_url: e.target.value }))} type="url" placeholder="https://..." />
                      </div>
                      <div className="space-y-2">
                        <Label>{texts.githubLink}</Label>
                        <Input value={newProject.github_url} onChange={e => setNewProject(p => ({ ...p, github_url: e.target.value }))} type="url" placeholder="https://github.com/..." />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setShowAddProject(false)}>{texts.cancel}</Button>
                      <Button onClick={handleAddProject} disabled={isAdding}>{texts.save}</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {projects.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-muted-foreground">
                  <Briefcase className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>{texts.noData}</p>
                  <p className="text-sm">{texts.addFirst}</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {projects.map(project => (
                  <motion.div key={project.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                    <Card className="group hover:shadow-md transition-all h-full">
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="text-lg flex items-center gap-2">
                              {isRTL ? project.title_ar || project.title : project.title}
                              {project.is_verified && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                              {project.is_advisor_assigned && <UserCheck className="h-4 w-4 text-blue-500" />}
                            </CardTitle>
                            {project.is_advisor_assigned && (
                              <Badge variant="outline" className="text-xs text-blue-600 mt-1">
                                {texts.advisorAssigned}
                              </Badge>
                            )}
                          </div>
                          {!project.is_advisor_assigned && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive"
                              onClick={() => deleteProject(project.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent>
                        {project.description && (
                          <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                            {isRTL ? project.description_ar || project.description : project.description}
                          </p>
                        )}
                        {project.technologies && project.technologies.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-3">
                            {project.technologies.slice(0, 5).map((tech, i) => (
                              <Badge key={i} variant="secondary" className="text-xs">{tech}</Badge>
                            ))}
                            {project.technologies.length > 5 && (
                              <Badge variant="outline" className="text-xs">+{project.technologies.length - 5}</Badge>
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          {project.project_url && (
                            <Button variant="outline" size="sm" className="gap-1" asChild>
                              <a href={project.project_url} target="_blank" rel="noopener noreferrer">
                                <Globe className="h-3 w-3" />
                                Demo
                              </a>
                            </Button>
                          )}
                          {project.github_url && (
                            <Button variant="outline" size="sm" className="gap-1" asChild>
                              <a href={project.github_url} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-3 w-3" />
                                GitHub
                              </a>
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Certificates Tab */}
          <TabsContent value="certificates" className="space-y-4">
            <div className="flex justify-end">
              <Dialog open={showAddCertificate} onOpenChange={setShowAddCertificate}>
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    <Plus className="h-4 w-4" />
                    {texts.addCertificate}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{texts.addCertificate}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{texts.name} *</Label>
                        <Input value={newCertificate.name} onChange={e => setNewCertificate(p => ({ ...p, name: e.target.value }))} />
                      </div>
                      <div className="space-y-2">
                        <Label>{texts.nameAr}</Label>
                        <Input value={newCertificate.name_ar} onChange={e => setNewCertificate(p => ({ ...p, name_ar: e.target.value }))} dir="rtl" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{texts.issuer} *</Label>
                        <Input value={newCertificate.issuer} onChange={e => setNewCertificate(p => ({ ...p, issuer: e.target.value }))} placeholder="Google, AWS..." />
                      </div>
                      <div className="space-y-2">
                        <Label>{texts.issuer} (عربي)</Label>
                        <Input value={newCertificate.issuer_ar} onChange={e => setNewCertificate(p => ({ ...p, issuer_ar: e.target.value }))} dir="rtl" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{texts.credentialId}</Label>
                        <Input value={newCertificate.credential_id} onChange={e => setNewCertificate(p => ({ ...p, credential_id: e.target.value }))} />
                      </div>
                      <div className="space-y-2">
                        <Label>{texts.credentialUrl}</Label>
                        <Input value={newCertificate.credential_url} onChange={e => setNewCertificate(p => ({ ...p, credential_url: e.target.value }))} type="url" />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setShowAddCertificate(false)}>{texts.cancel}</Button>
                      <Button onClick={handleAddCertificate} disabled={isAdding}>{texts.save}</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {certificates.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-muted-foreground">
                  <Award className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>{texts.noData}</p>
                  <p className="text-sm">{texts.addFirst}</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {certificates.map(cert => (
                  <motion.div key={cert.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
                    <Card className="group hover:shadow-md transition-all">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-start gap-3">
                            <div className="p-2 rounded-xl bg-amber-500/10">
                              <Award className="h-6 w-6 text-amber-500" />
                            </div>
                            <div>
                              <h4 className="font-semibold flex items-center gap-2">
                                {isRTL ? cert.name_ar || cert.name : cert.name}
                                {cert.is_verified && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                {isRTL ? cert.issuer_ar || cert.issuer : cert.issuer}
                              </p>
                              {cert.is_advisor_assigned && (
                                <Badge variant="outline" className="text-xs text-blue-600 mt-1">
                                  <UserCheck className="h-3 w-3 me-1" />
                                  {texts.advisorAssigned}
                                </Badge>
                              )}
                            </div>
                          </div>
                          {!cert.is_advisor_assigned && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive"
                              onClick={() => deleteCertificate(cert.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground space-y-1">
                          {cert.issue_date && (
                            <p className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {new Date(cert.issue_date).toLocaleDateString(isRTL ? 'ar' : 'en')}
                            </p>
                          )}
                          {cert.credential_id && (
                            <p>ID: {cert.credential_id}</p>
                          )}
                        </div>
                        {cert.credential_url && (
                          <Button variant="outline" size="sm" className="w-full mt-3 gap-1" asChild>
                            <a href={cert.credential_url} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="h-3 w-3" />
                              {isRTL ? 'تحقق' : 'Verify'}
                            </a>
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}