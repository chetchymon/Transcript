import { auth, db } from "./firebase";
import { OperationType, FirestoreErrorInfo, SavedTranscript } from "../types";
import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  query, 
  where, 
  deleteDoc, 
  serverTimestamp, 
  getDocFromServer 
} from "firebase/firestore";

// Helper to handle standard Firestore permission exceptions
function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Bootstrap testing connection to Firestore
export async function validateConnectionToFirestore() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log("[Firestore] Connection test passed.");
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("[Firestore] Connection failed: the client appears offline. Configure Firebase correctly.");
    }
  }
}

// Save a new transcript to Firestore collection
export async function saveVideoTranscript(transcript: {
  videoId: string;
  videoUrl: string;
  title: string;
  author: string;
  content: string;
  formattedContent: string;
}) {
  const path = "transcripts";
  if (!auth.currentUser) {
    throw new Error("You must be logged in to save transcripts.");
  }

  try {
    const collRef = collection(db, path);
    // Standard ID generation keeping ID safe for validation regex inside firestore.rules
    const docRef = doc(collRef);
    const userId = auth.currentUser.uid;

    const payload = {
      userId,
      videoId: transcript.videoId,
      videoUrl: transcript.videoUrl,
      title: transcript.title || "Untitled Video",
      author: transcript.author || "Unknown Uploader",
      content: transcript.content,
      formattedContent: transcript.formattedContent || "",
      createdAt: serverTimestamp()
    };

    await setDoc(docRef, payload);
    return { id: docRef.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Fetch saved transcripts for the current user
export async function fetchUserTranscripts(): Promise<SavedTranscript[]> {
  const path = "transcripts";
  if (!auth.currentUser) {
    return [];
  }

  try {
    const q = query(
      collection(db, path),
      where("userId", "==", auth.currentUser.uid)
    );
    const querySnapshot = await getDocs(q);
    const results: SavedTranscript[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      results.push({
        id: doc.id,
        userId: data.userId,
        videoId: data.videoId,
        videoUrl: data.videoUrl,
        title: data.title,
        author: data.author,
        content: data.content,
        formattedContent: data.formattedContent,
        createdAt: data.createdAt,
      });
    });

    // Client-side sort descending by creation date to avoid requiring manual composite indexes
    return results.sort((a, b) => {
      const timeA = a.createdAt?.seconds || 0;
      const timeB = b.createdAt?.seconds || 0;
      return timeB - timeA;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return [];
  }
}

// Delete a saved transcript
export async function deleteUserTranscript(transcriptId: string) {
  const path = `transcripts/${transcriptId}`;
  try {
    await deleteDoc(doc(db, "transcripts", transcriptId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
