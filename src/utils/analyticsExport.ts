// Analytics Export Utility - All fields in English only

interface ExcelRow {
  [key: string]: string | number;
}

const convertToCSV = (data: ExcelRow[], headers: { key: string; label: string }[]): string => {
  const headerRow = headers.map(h => `"${String(h.label).replace(/"/g, '""')}"`).join(',');
  const dataRows = data.map(row => 
    headers.map(h => {
      const value = row[h.key];
      const stringValue = value !== null && value !== undefined ? String(value) : '';
      // Always wrap in quotes and escape quotes for proper UTF-8 handling
      return `"${stringValue.replace(/"/g, '""')}"`;
    }).join(',')
  );
  return [headerRow, ...dataRows].join('\n');
};

const downloadFile = (content: string, filename: string, mimeType: string) => {
  // Add UTF-8 BOM for proper encoding in Excel and other programs
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + content], { type: mimeType + ';charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

interface AnalyticsExportData {
  student: {
    name: string;
    studentId: string;
    department: string;
    yearLevel: number;
    gpa: number;
    totalCredits: number;
    email: string;
  };
  summary: {
    cumulativeGPA: number;
    totalCompletedHours: number;
    remainingHours: number;
    passedCourses: number;
    failedCourses: number;
    progressPercentage: number;
  };
  semesters: Array<{
    academicYear: string;
    semester: string;
    semesterGPA: number;
    earnedCredits: number;
    courseCount: number;
    lastModified?: string;
  }>;
  courses: Array<{
    courseCode: string;
    courseName: string;
    credits: number;
    finalGrade: number | null;
    letterGrade: string | null;
    academicYear: string;
    semester: string;
    lastModified?: string;
  }>;
  gradeDistribution: Array<{
    grade: string;
    count: number;
  }>;
}

// Format date progressively: 1. 2024/2025 - First Semester, 2. 2024/2025 - Second Semester, etc.
const formatProgressiveDate = (index: number, academicYear: string, semester: string): string => {
  const semesterMap: Record<string, string> = {
    'الفصل الأول': 'First Semester',
    'الفصل الثاني': 'Second Semester',
    'الفصل الصيفي': 'Summer Semester',
  };
  const semesterEn = semesterMap[semester] || semester;
  return `${index + 1}. ${academicYear} - ${semesterEn}`;
};

export const exportAnalyticsReport = (data: AnalyticsExportData) => {
  const timestamp = new Date().toISOString().split('T')[0];
  const sections: string[] = [];

  // Student Information Section
  sections.push('=== STUDENT INFORMATION ===');
  const studentHeaders = [
    { key: 'field', label: 'Field' },
    { key: 'value', label: 'Value' }
  ];
  const studentData: ExcelRow[] = [
    { field: 'Name', value: data.student.name },
    { field: 'Student ID', value: data.student.studentId },
    { field: 'Department', value: data.student.department },
    { field: 'Year Level', value: data.student.yearLevel },
    { field: 'Email', value: data.student.email },
  ];
  sections.push(convertToCSV(studentData, studentHeaders));
  sections.push('');

  // Academic Summary Section
  sections.push('=== ACADEMIC SUMMARY ===');
  const summaryHeaders = [
    { key: 'metric', label: 'Metric' },
    { key: 'value', label: 'Value' }
  ];
  const summaryData: ExcelRow[] = [
    { metric: 'Cumulative GPA', value: data.summary.cumulativeGPA.toFixed(2) },
    { metric: 'Total Completed Hours', value: data.summary.totalCompletedHours },
    { metric: 'Remaining Hours', value: data.summary.remainingHours },
    { metric: 'Passed Courses', value: data.summary.passedCourses },
    { metric: 'Failed Courses', value: data.summary.failedCourses },
    { metric: 'Progress Percentage', value: `${data.summary.progressPercentage.toFixed(1)}%` },
  ];
  sections.push(convertToCSV(summaryData, summaryHeaders));
  sections.push('');

  // Semester History (Progressive Numbering)
  sections.push('=== SEMESTER HISTORY ===');
  const semesterHeaders = [
    { key: 'semester', label: 'Semester' },
    { key: 'gpa', label: 'GPA' },
    { key: 'earnedCredits', label: 'Earned Credits' },
    { key: 'courseCount', label: 'Course Count' },
    { key: 'lastModified', label: 'Last Modified' }
  ];
  const semesterData: ExcelRow[] = data.semesters.map((s, index) => ({
    semester: formatProgressiveDate(index, s.academicYear, s.semester),
    gpa: s.semesterGPA.toFixed(2),
    earnedCredits: s.earnedCredits,
    courseCount: s.courseCount,
    lastModified: s.lastModified || 'N/A'
  }));
  sections.push(convertToCSV(semesterData, semesterHeaders));
  sections.push('');

  // Grade Distribution
  sections.push('=== GRADE DISTRIBUTION ===');
  const gradeHeaders = [
    { key: 'grade', label: 'Grade' },
    { key: 'count', label: 'Count' }
  ];
  const gradeData: ExcelRow[] = data.gradeDistribution.map(g => ({
    grade: g.grade,
    count: g.count
  }));
  sections.push(convertToCSV(gradeData, gradeHeaders));
  sections.push('');

  // Course Details (Progressive Numbering by Semester)
  sections.push('=== COURSE DETAILS ===');
  const courseHeaders = [
    { key: 'no', label: 'No.' },
    { key: 'courseCode', label: 'Course Code' },
    { key: 'courseName', label: 'Course Name' },
    { key: 'credits', label: 'Credits' },
    { key: 'finalGrade', label: 'Final Grade' },
    { key: 'letterGrade', label: 'Letter Grade' },
    { key: 'semester', label: 'Semester' },
    { key: 'lastModified', label: 'Last Modified' }
  ];

  // Group courses by semester and number them progressively
  const semesterMap = new Map<string, Array<typeof data.courses[0] & { index: number }>>();
  data.courses.forEach(course => {
    const key = `${course.academicYear}|${course.semester}`;
    if (!semesterMap.has(key)) {
      semesterMap.set(key, []);
    }
    semesterMap.get(key)!.push({ ...course, index: 0 });
  });

  // Sort semesters chronologically
  const sortedSemesterKeys = Array.from(semesterMap.keys()).sort((a, b) => {
    const [yearA, semA] = a.split('|');
    const [yearB, semB] = b.split('|');
    if (yearA !== yearB) return yearA.localeCompare(yearB);
    const semOrder: Record<string, number> = {
      'الفصل الأول': 1,
      'الفصل الثاني': 2,
      'الفصل الصيفي': 3,
    };
    return (semOrder[semA] || 0) - (semOrder[semB] || 0);
  });

  let globalCourseIndex = 1;
  const courseData: ExcelRow[] = [];
  
  sortedSemesterKeys.forEach((key, semIndex) => {
    const [academicYear, semester] = key.split('|');
    const courses = semesterMap.get(key)!;
    
    courses.forEach(course => {
      courseData.push({
        no: globalCourseIndex++,
        courseCode: course.courseCode,
        courseName: course.courseName,
        credits: course.credits,
        finalGrade: course.finalGrade || 'N/A',
        letterGrade: course.letterGrade || 'N/A',
        semester: formatProgressiveDate(semIndex, academicYear, semester),
        lastModified: course.lastModified || 'N/A'
      });
    });
  });

  sections.push(convertToCSV(courseData, courseHeaders));

  // Combine all sections
  const content = sections.join('\n');
  const filename = `analytics_report_${data.student.studentId}_${timestamp}.csv`;
  
  downloadFile(content, filename, 'text/csv');
};
