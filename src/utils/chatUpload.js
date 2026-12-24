import { storage } from './firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

/**
 * Generates a unique file name.
 * @param {string} ext - The file extension (e.g. 'png', 'mp3')
 * @returns {string} - A unique file name
 */
function generateUniqueFileName(ext) {
  const timestamp = Date.now();
  const randomStr = Math.random().toString(36).substring(2, 11);
  return `${timestamp}-${randomStr}.${ext}`;
}

/**
 * Uploads a blob/file to Firebase Storage (folder 'images' / 'voice').
 * @param {File|Blob} fileOrBlob - The file/blob to upload
 * @param {'image'|'audio'} type - The attachment type
 * @returns {Promise<string>} - The public URL of the uploaded attachment
 */
export async function uploadChatAttachment(fileOrBlob, type) {
  if (!fileOrBlob) throw new Error('File tidak valid.');

  const folder = type === 'image' ? 'images' : 'voice';

  // Extract extension or use fallback
  let ext = 'bin';
  if (fileOrBlob.name) {
    ext = fileOrBlob.name.split('.').pop();
  } else if (fileOrBlob.type) {
    ext = fileOrBlob.type.split('/').pop().split(';')[0];
  }

  if (type === 'audio' && ext === 'octet-stream') {
    ext = 'webm';
  } else if (type === 'image' && ext === 'octet-stream') {
    ext = 'jpg';
  }

  const fileName = `${folder}/${generateUniqueFileName(ext)}`;
  const fileRef = ref(storage, fileName);

  try {
    // Upload the file to Firebase Storage
    const metadata = {};
    if (fileOrBlob.type) metadata.contentType = fileOrBlob.type;
    await uploadBytes(fileRef, fileOrBlob, metadata);

    // Retrieve download URL (URL ini mengandung token akses dan bisa dibagikan publik)
    return await getDownloadURL(fileRef);
  } catch (error) {
    console.error('Failed to upload file to Firebase Storage:', error);
    throw new Error(`Upload gagal: ${error.message}`);
  }
}
