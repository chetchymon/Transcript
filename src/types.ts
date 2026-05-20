export type TranscriptData = {
  content: string;
  metadata?: {
    title?: string;
    author?: string;
    videoId?: string;
    videoUrl?: string;
  };
};

export interface SavedTranscript {
  id: string;
  userId: string;
  videoId: string;
  videoUrl: string;
  title: string;
  author: string;
  content: string;
  formattedContent: string;
  createdAt: any; // Firestore Timestamp
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
  };
}
