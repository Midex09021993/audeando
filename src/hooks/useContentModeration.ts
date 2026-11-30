import { useCallback } from "react";

interface ModerationResult {
  safe: boolean;
  reason?: string;
}

export const useContentModeration = () => {
  // Quick local check for obvious slurs in display names (instant, no API call)
  const quickDisplayNameCheck = useCallback((name: string): boolean => {
    const slurPatterns = [
      /\b(n+[i1]+g+[g3]+[a@e]+r?s?)\b/gi,
      /\b(f+[a@]+g+[o0]+t+s?)\b/gi,
      /\b(k+[i1]+k+e+s?)\b/gi,
      /\b(ch+[i1]+n+k+s?)\b/gi,
      /\b(sp+[i1]+c+s?)\b/gi,
      /\b(tr+[a@]+n+n+[yi1]+e?s?)\b/gi,
    ];
    
    return !slurPatterns.some(pattern => pattern.test(name));
  }, []);

  // Quick local check for obvious bad words in chat (instant, no API call)
  const quickTextCheck = useCallback((text: string): boolean => {
    const badWords = [
      /\b(n+[i1]+g+[g3]+[a@e]+r?)\b/gi,
      /\b(f+[a@]+g+[o0]+t+)\b/gi,
    ];
    
    return !badWords.some(pattern => pattern.test(text));
  }, []);

  // Simplified moderation that only uses local checks
  const moderateDisplayName = useCallback(async (name: string): Promise<ModerationResult> => {
    const trimmed = name.trim();
    if (!trimmed) return { safe: true };
    
    const isLocallyOk = quickDisplayNameCheck(trimmed);
    return { 
      safe: isLocallyOk, 
      reason: isLocallyOk ? undefined : "Display name contains inappropriate content" 
    };
  }, [quickDisplayNameCheck]);

  const moderateText = useCallback(async (text: string): Promise<ModerationResult> => {
    const isLocallyOk = quickTextCheck(text);
    return { 
      safe: isLocallyOk, 
      reason: isLocallyOk ? undefined : "Message contains inappropriate content" 
    };
  }, [quickTextCheck]);

  return {
    moderateText,
    moderateDisplayName,
    quickTextCheck,
    quickDisplayNameCheck,
    isChecking: false, // Always false since we don't do async API checks
  };
};
