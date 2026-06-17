// Next.js 16 ISX runtime types
// This file provides type declarations for the ISX runtime module
// to resolve the "Cannot find module 'isx-rt/runtime'" error

// Global module declaration for ISX runtime
declare module 'isx-rt/runtime' {
  import { ComponentType } from 'react';
  
  export interface ISXData {
    data: unknown;
    error: Error | null;
    isLoading: boolean;
  }
  
  export function useISX(): ISXData;
  
  export interface ISXComponentProps {
    src: string;
    fallback?: React.ReactNode;
    children?: React.ReactNode;
  }
  
  export const ISX: ComponentType<ISXComponentProps>;
  export const ISXComponent: ComponentType<ISXComponentProps>;
}

// Support for JSX intrinsic elements
declare global {
  namespace JSX {
    interface IntrinsicElements {
      'isx-rt/runtime': {
        src?: string;
        fallback?: React.ReactNode;
        children?: React.ReactNode;
      };
    }
  }
}

export {};
