import { supabase, isSupabaseConfigured, CHAT_BUCKET } from './supabase';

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
 * Uploads a blob/file to the Supabase Storage bucket 'chat_attachments'.
 * @param {File|Blob} fileOrBlob - The file/blob to upload
 * @param {'image'|'audio'} type - The attachment type
 * @returns {Promise<string>} - The public URL of the uploaded attachment
 */
export async function uploadChatAttachment(fileOrBlob, type) {
  if (!fileOrBlob) throw new Error('File tidak valid.');

  if (!isSupabaseConfigured) {
    throw new Error(
      'Storage belum diatur. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env (lihat STORAGE_GUIDE.md).'
    );
  }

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

  const path = `${folder}/${generateUniqueFileName(ext)}`;

  const options = { cacheControl: '3600', upsert: false };
  if (fileOrBlob.type) options.contentType = fileOrBlob.type;

  const { error } = await supabase.storage.from(CHAT_BUCKET).upload(path, fileOrBlob, options);
  if (error) {
    console.error('Failed to upload file to Supabase Storage:', error);
    throw new Error(error.message || 'Upload gagal');
  }

  const { data } = supabase.storage.from(CHAT_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
