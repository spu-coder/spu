/**
 * Orchestration Layer for Agentic RAG
 * 
 * يوفر طبقة تنسيق (Orchestration Layer) للتحكم في تدفق استدعاء الأدوات
 * بدلاً من الاعتماد الكلي على موجه النظام (System Prompt)
 * 
 * هذا يحل مشكلة الاعتماد المفرط على LLM لتفسير التعليمات المعقدة
 */

// =============================================================================
// FINITE STATE MACHINE (FSM) - آلة الحالات المحدودة
// =============================================================================

export enum AgentState {
  INITIAL_QUERY = 'INITIAL_QUERY',
  TOOL_EXECUTION = 'TOOL_EXECUTION',
  RAG_SEARCH = 'RAG_SEARCH',
  DATA_RETRIEVAL = 'DATA_RETRIEVAL',
  ANSWER_GENERATION = 'ANSWER_GENERATION',
  ERROR_RECOVERY = 'ERROR_RECOVERY',
  COMPLETED = 'COMPLETED'
}

export interface AgentContext {
  state: AgentState;
  query: string;
  studentContext?: any;
  toolsExecuted: string[];
  ragSearched: boolean;
  dataRetrieved: boolean;
  errors: Array<{ tool: string; error: string }>;
  iteration: number;
  maxIterations: number;
}

// =============================================================================
// TOOL EXECUTION ORCHESTRATOR
// =============================================================================

export class ToolOrchestrator {
  private context: AgentContext;

  constructor(query: string, studentContext?: any, maxIterations: number = 5) {
    this.context = {
      state: AgentState.INITIAL_QUERY,
      query,
      studentContext,
      toolsExecuted: [],
      ragSearched: false,
      dataRetrieved: false,
      errors: [],
      iteration: 0,
      maxIterations
    };
  }

  /**
   * يحدد الأدوات المطلوبة بناءً على نوع السؤال
   */
  determineRequiredTools(query: string, studentContext?: any): string[] {
    const queryLower = query.toLowerCase();
    const requiredTools: string[] = [];

    // ⚠️ قاعدة ذهبية: Qdrant (search_knowledge_base) مطلوب دائماً للأسئلة الأكاديمية
    const academicKeywords = [
      'مقرر', 'مادة', 'توصيف', 'لائحة', 'قرار', 'تعليمات', 'امتحان',
      'طلب', 'رسوم', 'أنواع', 'قواعد', 'نظام', 'قانون', 'course', 'regulation'
    ];
    
    const isAcademicQuery = academicKeywords.some(keyword => queryLower.includes(keyword));
    
    if (isAcademicQuery) {
      requiredTools.push('search_knowledge_base');
    }

    // تحديد الأدوات الأخرى بناءً على نوع السؤال
    if (queryLower.includes('معدل') || queryLower.includes('gpa') || queryLower.includes('معدلي')) {
      // لا حاجة لأدوات إذا كانت البيانات موجودة في Context
      if (!studentContext?.gpa) {
        requiredTools.push('get_my_profile');
      }
    }

    if (queryLower.includes('مقررات') && (queryLower.includes('مقترح') || queryLower.includes('قادم') || queryLower.includes('next'))) {
      requiredTools.push('get_recommended_courses_for_next_semester');
    }

    if (queryLower.includes('متطلب') || queryLower.includes('prerequisite')) {
      requiredTools.push('get_prerequisites');
    }

    if (queryLower.includes('إحصائيات') || queryLower.includes('statistics')) {
      requiredTools.push('get_course_statistics');
    }

    if (queryLower.includes('تحسين') || queryLower.includes('improve')) {
      requiredTools.push('predict_gpa_improvement');
    }

    if (queryLower.includes('تقدم') || queryLower.includes('progress')) {
      requiredTools.push('analyze_study_plan_progress');
    }

    return requiredTools;
  }

  /**
   * يتحقق من أن جميع الأدوات المطلوبة تم تنفيذها
   */
  checkRequiredToolsExecuted(requiredTools: string[]): { allExecuted: boolean; missing: string[] } {
    const missing = requiredTools.filter(tool => !this.context.toolsExecuted.includes(tool));
    return {
      allExecuted: missing.length === 0,
      missing
    };
  }

  /**
   * يتحقق من أن RAG search تم تنفيذه (مطلوب دائماً للأسئلة الأكاديمية)
   */
  ensureRAGSearchExecuted(): boolean {
    if (!this.context.ragSearched) {
      // إذا لم يتم البحث في RAG بعد، يجب إضافته للأدوات المطلوبة
      return false;
    }
    return true;
  }

  /**
   * يسجل تنفيذ أداة
   */
  recordToolExecution(toolName: string, success: boolean, error?: string): void {
    if (!this.context.toolsExecuted.includes(toolName)) {
      this.context.toolsExecuted.push(toolName);
    }

    if (toolName === 'search_knowledge_base') {
      this.context.ragSearched = true;
    }

    if (!success && error) {
      this.context.errors.push({ tool: toolName, error });
    }
  }

  /**
   * يحدد الحالة التالية بناءً على النتائج الحالية
   */
  determineNextState(toolResults: Array<{ tool: string; success: boolean; hasData: boolean }>): AgentState {
    const hasErrors = this.context.errors.length > 0;
    const hasRAGData = this.context.ragSearched && toolResults.some(r => r.tool === 'search_knowledge_base' && r.hasData);
    const hasOtherData = toolResults.some(r => r.hasData);

    // إذا كان هناك أخطاء، انتقل إلى حالة التعافي
    if (hasErrors && this.context.iteration < this.context.maxIterations) {
      return AgentState.ERROR_RECOVERY;
    }

    // إذا تم البحث في RAG وحصلنا على بيانات، يمكن الانتقال لتوليد الإجابة
    if (hasRAGData || hasOtherData) {
      return AgentState.ANSWER_GENERATION;
    }

    // إذا لم نحصل على بيانات بعد، جرب البحث مرة أخرى
    if (this.context.iteration < this.context.maxIterations) {
      return AgentState.RAG_SEARCH;
    }

    // إذا وصلنا للحد الأقصى من التكرارات، انتقل لتوليد الإجابة حتى بدون بيانات
    return AgentState.ANSWER_GENERATION;
  }

  /**
   * يحصل على السياق الحالي
   */
  getContext(): AgentContext {
    return { ...this.context };
  }

  /**
   * يحدث الحالة
   */
  updateState(newState: AgentState): void {
    this.context.state = newState;
    this.context.iteration++;
  }

  /**
   * يتحقق من إمكانية الانتقال لتوليد الإجابة
   */
  canGenerateAnswer(): { can: boolean; reason?: string } {
    // ⚠️ قاعدة حرجة: يجب البحث في RAG أولاً للأسئلة الأكاديمية
    const academicKeywords = [
      'مقرر', 'مادة', 'توصيف', 'لائحة', 'قرار', 'تعليمات', 'امتحان',
      'طلب', 'رسوم', 'أنواع', 'قواعد', 'نظام', 'قانون'
    ];
    
    const queryLower = this.context.query.toLowerCase();
    const isAcademicQuery = academicKeywords.some(keyword => queryLower.includes(keyword));

    if (isAcademicQuery && !this.context.ragSearched) {
      return {
        can: false,
        reason: 'يجب البحث في Qdrant (RAG) أولاً للأسئلة الأكاديمية'
      };
    }

    // إذا وصلنا للحد الأقصى من التكرارات، يجب توليد الإجابة حتى بدون بيانات
    if (this.context.iteration >= this.context.maxIterations) {
      return { can: true };
    }

    // إذا حصلنا على بيانات من RAG أو أدوات أخرى، يمكن توليد الإجابة
    if (this.context.ragSearched || this.context.dataRetrieved) {
      return { can: true };
    }

    return {
      can: false,
      reason: 'لم يتم الحصول على بيانات كافية بعد'
    };
  }

  /**
   * يحصل على رسالة توجيهية للـ LLM بناءً على الحالة الحالية
   */
  getGuidanceMessage(): string {
    const { state, ragSearched, toolsExecuted, errors } = this.context;

    switch (state) {
      case AgentState.INITIAL_QUERY:
        return 'ابدأ بتحليل السؤال وتحديد الأدوات المطلوبة. تذكر: يجب البحث في Qdrant (search_knowledge_base) دائماً للأسئلة الأكاديمية.';

      case AgentState.RAG_SEARCH:
        if (!ragSearched) {
          return '⚠️ مهم جداً: يجب البحث في Qdrant (search_knowledge_base) الآن قبل الإجابة. استخدم search_knowledge_base مع sources: ["rag"] للبحث في قاعدة المعرفة.';
        }
        return 'تم البحث في RAG. يمكنك الآن استخدام النتائج المسترجعة للإجابة.';

      case AgentState.TOOL_EXECUTION:
        const missingTools = this.determineRequiredTools(this.context.query, this.context.studentContext)
          .filter(tool => !toolsExecuted.includes(tool));
        if (missingTools.length > 0) {
          return `يجب تنفيذ الأدوات التالية: ${missingTools.join(', ')}`;
        }
        return 'تم تنفيذ جميع الأدوات المطلوبة.';

      case AgentState.ERROR_RECOVERY:
        if (errors.length > 0) {
          const lastError = errors[errors.length - 1];
          return `حدث خطأ في الأداة ${lastError.tool}: ${lastError.error}. جرب أداة بديلة أو أعد المحاولة.`;
        }
        return 'تم التعافي من الأخطاء. يمكنك المتابعة.';

      case AgentState.ANSWER_GENERATION:
        return 'يمكنك الآن توليد الإجابة بناءً على البيانات المسترجعة. تأكد من ذكر المصادر بوضوح.';

      default:
        return '';
    }
  }
}

// =============================================================================
// ERROR HANDLING ENHANCEMENTS
// =============================================================================

export interface ToolError {
  tool: string;
  error: string;
  timestamp: number;
  retryable: boolean;
  suggestedAction?: string;
}

export class ErrorHandler {
  /**
   * يحلل الخطأ ويقترح إجراءً بديلاً
   */
  static analyzeError(error: any, toolName: string): ToolError {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorString = errorMessage.toLowerCase();

    let retryable = false;
    let suggestedAction: string | undefined;

    // تحديد نوع الخطأ
    if (errorString.includes('timeout') || errorString.includes('time')) {
      retryable = true;
      suggestedAction = 'الأداة تجاوزت الوقت المسموح. جرب أداة بديلة أو أعد المحاولة.';
    } else if (errorString.includes('rate limit') || errorString.includes('429')) {
      retryable = true;
      suggestedAction = 'تم تجاوز حد الطلبات. انتظر قليلاً ثم أعد المحاولة.';
    } else if (errorString.includes('not found') || errorString.includes('404')) {
      retryable = false;
      suggestedAction = 'المعلومة غير موجودة في قاعدة البيانات. ابحث بصياغة مختلفة أو استخدم أداة بديلة.';
    } else if (errorString.includes('unauthorized') || errorString.includes('401')) {
      retryable = false;
      suggestedAction = 'خطأ في المصادقة. تأكد من ربط حسابك برقم جامعي.';
    } else {
      retryable = true;
      suggestedAction = 'حدث خطأ غير متوقع. جرب أداة بديلة أو أعد المحاولة.';
    }

    return {
      tool: toolName,
      error: errorMessage,
      timestamp: Date.now(),
      retryable,
      suggestedAction
    };
  }

  /**
   * يحول رسالة الخطأ إلى تنسيق يمكن للـ LLM فهمه
   */
  static formatErrorForLLM(error: ToolError): string {
    return `⚠️ خطأ في الأداة ${error.tool}: ${error.error}\n💡 اقتراح: ${error.suggestedAction || 'جرب أداة بديلة'}`;
  }
}
