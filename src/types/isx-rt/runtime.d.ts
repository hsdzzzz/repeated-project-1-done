// ISX Runtime module types for Next.js 16
export function useISX<T = unknown>(): {
  data: T | undefined;
  error: Error | null;
  isLoading: boolean;
};

export interface ISXProps {
  src?: string;
  fallback?: React.ReactNode;
  children?: React.ReactNode;
}

export const ISX: React.FC<ISXProps>;
export const ISXComponent: React.FC<ISXProps>;

export default { useISX, ISX, ISXComponent };
