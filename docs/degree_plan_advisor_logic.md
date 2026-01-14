# Academic Advisor Logic - Pseudo-code

## Function: `get_recommended_courses_for_next_semester`

### Input:
- `student_id`: Student identifier
- `degree_plan_id`: The active degree plan for student's major

### Algorithm:

```
1. LOAD STUDENT CONTEXT:
   - Fetch student's academic records (all courses taken with grades)
   - Get student's current GPA and completed credits
   - Identify student's degree plan and current standing

2. DETERMINE CURRENT SEMESTER POSITION:
   - Analyze completed courses against degree plan
   - Find the highest semester number where ALL core courses are completed
   - Set current_semester = that semester + 1 (next logical semester)
   
   Example:
   - Student completed all Sem 1-3 courses → current_semester = 4
   - Student completed Sem 1-2 but missing one from Sem 3 → current_semester = 3 (must catch up)

3. GAP ANALYSIS (Find Missing Courses):
   
   FOR each semester from 1 to current_semester:
     FOR each required course in that semester:
       IF course NOT in student's completed courses:
         ADD to missing_courses[] with priority = (current_semester - course_semester)
   
   SORT missing_courses by priority (descending - most urgent first)
   
4. GET NEXT SEMESTER COURSES:
   - Fetch all courses for semester = current_semester from degree plan
   - Filter: is_core = TRUE OR is_optional = FALSE (only required courses for now)
   
5. PREREQUISITE VALIDATION:
   
   FOR each course in next_semester_courses:
     CALL can_take_course(student_id, course_id)
     
     IF can_take = FALSE:
       IF missing_prerequisites found:
         - REMOVE course from next_semester_courses[]
         - ADD missing prerequisites to recommended_courses[] with HIGH priority
         - Mark: "You must take [PREREQ] before [COURSE]"
       
       IF failed_prerequisites found (grade too low):
         - REMOVE course from next_semester_courses[]
         - ADD failed prerequisite to recommended_courses[] with HIGH priority
         - Mark: "You must retake [PREREQ] (your grade X was below required Y)"
     
     IF can_take = TRUE:
       ADD to recommended_courses[]
   
6. CO-REQUISITE HANDLING:
   
   FOR each course in recommended_courses:
     IF course has strict co-requisites:
       FOR each co-requisite:
         IF co-requisite NOT in recommended_courses AND NOT completed:
           ADD co-requisite to recommended_courses[]
           Mark: "Must take together with [COURSE]"

7. CREDIT LIMIT CHECK:
   - Calculate total_credits = SUM(credits) of all recommended_courses
   - Get max_semester_credits from degree_plan (default: 18)
   - Get min_semester_credits from degree_plan (default: 12)
   
   IF total_credits > max_semester_credits:
     - SORT recommended_courses by priority (from gap analysis)
     - Keep only top courses until total_credits <= max_semester_credits
     - Mark removed courses: "Consider taking next semester due to credit limit"
   
   IF total_credits < min_semester_credits AND missing_courses exist:
     - Add missing courses from previous semesters until min_semester_credits reached
     - Priority: oldest missing courses first

8. PRIORITY CALCULATION:
   
   FOR each course in recommended_courses:
     priority = calculate_course_priority(student_id, course_id, current_semester)
     
     Factors:
     - How many semesters behind: (current_semester - course_semester) * 10
     - Is prerequisite for future courses: +50 if yes
     - Is core course: +20 if yes
     - Is missing prerequisite blocking other courses: +30
   
   SORT recommended_courses by priority (descending)

9. GENERATE RECOMMENDATIONS:
   
   FOR each course in recommended_courses (sorted):
     - Get course statistics (pass_rate, avg_grade, difficulty)
     - Predict student's expected grade:
       
       IF student GPA >= 3.5 AND course difficulty = 'easy':
         predicted_grade = course_stats.avg_grade + 10
       ELSE IF student GPA >= 3.0 AND course difficulty = 'medium':
         predicted_grade = course_stats.avg_grade + 5
       ELSE IF student GPA >= 2.5:
         predicted_grade = course_stats.avg_grade
       ELSE:
         predicted_grade = course_stats.avg_grade - 5
     
     - Calculate expected GPA impact using predict_gpa_improvement()
   
10. OUTPUT FORMAT:
    
    {
      "current_semester": 4,
      "recommended_semester": 5,
      "recommendations": [
        {
          "course_code": "CIFC.5.01",
          "course_name": "Advanced Algorithms",
          "credits": 3,
          "priority": 85,
          "reason": "Next semester core course",
          "prerequisites_met": true,
          "predicted_grade": 82.5,
          "expected_gpa_impact": 0.05,
          "course_stats": {
            "pass_rate": 78.5,
            "avg_grade": 75.2,
            "difficulty": "hard"
          }
        },
        {
          "course_code": "CIAC.3.02",
          "course_name": "Database Systems",
          "credits": 3,
          "priority": 70,
          "reason": "Missing prerequisite for CIFC.5.01",
          "prerequisites_met": true,
          "predicted_grade": 80.0,
          "expected_gpa_impact": 0.03
        }
      ],
      "missing_courses_from_previous_semesters": [
        {
          "course_code": "MATH.2.01",
          "semester_missed": 2,
          "priority": 90,
          "reason": "Blocks 3 future courses"
        }
      ],
      "total_recommended_credits": 15,
      "warnings": [
        "You are missing MATH.2.01 from Semester 2. Take it now before Semester 6 courses."
      ],
      "gpa_projection": {
        "current_gpa": 2.85,
        "projected_gpa_after_semester": 2.95,
        "improvement": 0.10
      }
    }

```

## Key Decision Points:

1. **Current Semester Determination:**
   - Strict: All core courses of previous semesters must be completed
   - Flexible: Allow one missing course if it's optional
   
2. **Prerequisite Enforcement:**
   - STRICT: Block course if prerequisite missing or failed
   - RECOMMENDED: Warn but allow if student has strong GPA
   
3. **Credit Limits:**
   - Hard limit: Never exceed max_semester_credits
   - Soft limit: Warn if exceeding but allow if critical course
   
4. **Priority Calculation:**
   - Missing prerequisite blocking future courses = Highest priority
   - Old missed courses = High priority
   - Next semester core courses = Medium-high priority
   - Electives = Lower priority

## Integration with AI Chat:

The AI will call this function and format the response in natural language:

```
"Based on your transcript, you're currently in Semester 4. 
For Semester 5, I recommend registering for:

1. CIFC.5.01 - Advanced Algorithms (3 credits) [CORE]
   - Priority: High (next semester core)
   - Expected grade: B (82%)
   - This will raise your GPA to 2.90

2. CIAC.3.02 - Database Systems (3 credits) [MISSING PREREQ]
   - ⚠️ You must take this before CIFC.6.01
   - Expected grade: B+ (85%)

⚠️ WARNING: You're missing MATH.2.01 from Semester 2. 
This blocks 3 courses in future semesters. I strongly recommend 
taking it this semester as well."
```
