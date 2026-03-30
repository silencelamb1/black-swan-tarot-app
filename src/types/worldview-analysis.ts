/**
 * 世界观分析结果类型定义
 */

import { FatePath } from './index';
import { AeonInfo } from './index';
import { EndingType, EndingAnalysis } from './ending-types';

/**
 * 命途得分
 */
export interface FatePathScore {
  path: FatePath;
  score: number; // 0-100的得分
}

/**
 * 命途分析结果
 */
export interface FateAnalysisResult {
  primary: FatePathScore;          // 主要命途
  secondary?: FatePathScore;       // 次要命途
  tertiary?: FatePathScore;        // 第三命途（可选）
  allScores: FatePathScore[];      // 所有命途得分
  confidence: number;              // 置信度 0-1
}

/**
 * 世界观分析结果
 * 包含命途分析、星神引用和结局分类
 */
export interface WorldviewAnalysis {
  fateAnalysis: FateAnalysisResult;   // 命途分析
  aeons: AeonInfo[];                  // 相关星神引用
  ending: EndingAnalysis;             // 结局分类
  summary: string;                    // 分析摘要
  timestamp: number;                  // 分析时间戳
}

/**
 * 简化的世界观分析（用于状态管理）
 */
export interface SimpleWorldviewAnalysis {
  primaryFatePath: FatePath;          // 主要命途
  primaryAeon: string;                // 主要星神名称
  endingType: EndingType;             // 结局类型
  confidence: number;                 // 总体置信度
}

/**
 * 分析配置选项
 */
export interface AnalysisOptions {
  includeSecondary: boolean;          // 是否包含次要命途
  includeAeons: boolean;              // 是否包含星神引用
  includeEnding: boolean;             // 是否包含结局分类
  complexity: 'simple' | 'standard' | 'detailed'; // 分析复杂度
}