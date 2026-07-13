import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { Invoice } from '../types';

// Initialize Firebase App
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Google Auth Provider with all requested Drive scopes
const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/drive');
provider.addScope('https://www.googleapis.com/auth/drive.file');

// In-memory token storage (Do NOT put in localStorage for security)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

/**
 * Initializes the auth listener.
 * Returns an unsubscribe function.
 */
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // If logged in via Firebase but token not in memory, we need to sign-in again
        // to retrieve the OAuth token.
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

/**
 * Initiates Google Sign-In with popup.
 */
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Google Sign-In');
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Google Sign-In Error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

/**
 * Gets cached access token.
 */
export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

/**
 * Logs the user out.
 */
export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};

/**
 * Helper to fetch with Google Drive authorization.
 */
async function driveFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    throw new Error('User is not signed in or access token is missing.');
  }

  const headers = {
    ...options.headers,
    Authorization: `Bearer ${token}`,
  };

  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    const errText = await response.text();
    console.error(`Google Drive API error on ${url}:`, errText);
    throw new Error(`Google Drive API error (${response.status}): ${errText || response.statusText}`);
  }

  return response;
}

/**
 * Search for a file or folder by name and mimeType.
 */
export async function findDriveItem(name: string, mimeType: string, parentId?: string): Promise<string | null> {
  let query = `name = '${name.replace(/'/g, "\\'")}' and mimeType = '${mimeType}' and trashed = false`;
  if (parentId) {
    query += ` and '${parentId}' in parents`;
  }

  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`;
  const res = await driveFetch(url);
  const data = await res.json();

  if (data.files && data.files.length > 0) {
    return data.files[0].id;
  }
  return null;
}

/**
 * Creates a folder if it doesn't already exist and returns its ID.
 */
export async function getOrCreateFolder(folderName: string = 'Invoice Pro'): Promise<string> {
  // Check if exists
  const existingId = await findDriveItem(folderName, 'application/vnd.google-apps.folder');
  if (existingId) {
    return existingId;
  }

  // Create folder
  const metadata = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
  };

  const res = await driveFetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(metadata),
  });

  const folder = await res.json();
  return folder.id;
}

/**
 * Saves a single invoice as a readable JSON/Text file in the designated "Invoice Pro" folder.
 */
export async function exportInvoiceToDrive(invoice: Invoice, format: 'json' | 'text' = 'json'): Promise<string> {
  const folderId = await getOrCreateFolder();
  const filename = `${invoice.invoiceNumber}_${invoice.clientName.replace(/[^a-z0-9]/gi, '_')}.${format === 'json' ? 'json' : 'txt'}`;

  // Check if file already exists
  const existingFileId = await findDriveItem(filename, format === 'json' ? 'application/json' : 'text/plain', folderId);

  let fileContent = '';
  let mimeType = '';

  if (format === 'json') {
    fileContent = JSON.stringify(invoice, null, 2);
    mimeType = 'application/json';
  } else {
    // Generate clean text receipt
    const itemsText = invoice.items.map(item => 
      `- ${item.description}: ${item.quantity} x ${invoice.currency} ${item.price.toFixed(2)} = ${invoice.currency} ${(item.quantity * item.price).toFixed(2)}`
    ).join('\n');
    
    const subtotal = invoice.items.reduce((sum, item) => sum + (item.quantity * item.price), 0);
    const tax = subtotal * 0.15; // 15% estimated or similar
    const total = subtotal + tax - (invoice.discountType === 'flat' ? invoice.discountValue : invoice.discountType === 'percent' ? (subtotal * invoice.discountValue / 100) : 0);

    fileContent = `=========================================
INVOICE PRO - ELECTRONIC RECEIPT
=========================================
Invoice Number : ${invoice.invoiceNumber}
Status         : ${invoice.paymentStatus.toUpperCase()}
Date Generated : ${new Date(invoice.createdAt).toLocaleDateString()}
Issuer         : ${invoice.yourName}
Recipient      : ${invoice.clientName}

-----------------------------------------
ITEMS:
-----------------------------------------
${itemsText}

-----------------------------------------
SUMMARY:
-----------------------------------------
Subtotal       : ${invoice.currency} ${subtotal.toFixed(2)}
Discount       : ${invoice.discountType !== 'none' ? `${invoice.discountType === 'percent' ? `${invoice.discountValue}%` : `${invoice.currency} ${invoice.discountValue}`} (${invoice.discountType})` : 'None'}
Grand Total    : ${invoice.currency} ${total.toFixed(2)}
Amount Paid    : ${invoice.currency} ${(invoice.amountPaid || 0).toFixed(2)}
Balance Due    : ${invoice.currency} ${(total - (invoice.amountPaid || 0)).toFixed(2)}

-----------------------------------------
MEMO / DETAILS:
${invoice.invoiceDetails || 'No additional notes.'}
=========================================
Thank you for your business!
`;
    mimeType = 'text/plain';
  }

  const boundary = 'invoice_pro_multipart_boundary';
  
  if (existingFileId) {
    // Update existing file content
    const res = await driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media`, {
      method: 'PATCH',
      headers: {
        'Content-Type': mimeType,
      },
      body: fileContent,
    });
    return filename;
  } else {
    // Create new file with multipart body (metadata + content)
    const metadata = {
      name: filename,
      mimeType: mimeType,
      parents: [folderId],
    };

    const multipartBody = 
      `\r\n--${boundary}\r\n` +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      `\r\n--${boundary}\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n` +
      fileContent +
      `\r\n--${boundary}--` +
      '\r\n';

    await driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    });

    return filename;
  }
}

/**
 * Saves/Backups the entire invoice ledger to Google Drive in the "Invoice Pro" folder.
 */
export async function backupLedgerToDrive(invoices: Invoice[]): Promise<string> {
  const folderId = await getOrCreateFolder();
  const filename = 'invoice_pro_ledger_backup.json';

  // Check if ledger file already exists
  const existingFileId = await findDriveItem(filename, 'application/json', folderId);
  const fileContent = JSON.stringify(invoices, null, 2);
  const mimeType = 'application/json';

  if (existingFileId) {
    // Update content
    await driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media`, {
      method: 'PATCH',
      headers: {
        'Content-Type': mimeType,
      },
      body: fileContent,
    });
    return filename;
  } else {
    // Create new multipart
    const boundary = 'invoice_pro_ledger_multipart';
    const metadata = {
      name: filename,
      mimeType: mimeType,
      parents: [folderId],
    };

    const multipartBody = 
      `\r\n--${boundary}\r\n` +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      `\r\n--${boundary}\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n` +
      fileContent +
      `\r\n--${boundary}--` +
      '\r\n';

    await driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    });

    return filename;
  }
}

/**
 * Restores/Loads the invoice ledger from Google Drive.
 * Returns null if no backup exists.
 */
export async function restoreLedgerFromDrive(): Promise<Invoice[] | null> {
  const folderId = await getOrCreateFolder();
  const filename = 'invoice_pro_ledger_backup.json';

  const fileId = await findDriveItem(filename, 'application/json', folderId);
  if (!fileId) {
    return null;
  }

  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`);
  const data = await res.json();
  return data as Invoice[];
}

/**
 * Saves a JPEG image of the invoice to Google Drive in the "Invoice Pro" folder.
 */
export async function exportImageToDrive(invoice: Invoice, base64Data: string): Promise<string> {
  const folderId = await getOrCreateFolder();
  const filename = `${invoice.invoiceNumber}_${invoice.clientName.replace(/[^a-z0-9]/gi, '_')}.jpg`;

  // Remove the base64 header (e.g. "data:image/jpeg;base64,")
  const base64Content = base64Data.split(',')[1];
  
  // Convert base64 to binary byte array (Uint8Array)
  const binaryString = window.atob(base64Content);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const existingFileId = await findDriveItem(filename, 'image/jpeg', folderId);

  if (existingFileId) {
    // Update existing file content
    await driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'image/jpeg',
      },
      body: bytes,
    });
    return filename;
  } else {
    // Create new file metadata first
    const metadata = {
      name: filename,
      mimeType: 'image/jpeg',
      parents: [folderId],
    };

    const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(metadata),
    });

    const fileMeta = await createRes.json();
    const fileId = fileMeta.id;

    // Upload raw JPEG bytes
    await driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'image/jpeg',
      },
      body: bytes,
    });

    return filename;
  }
}

