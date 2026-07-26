'use server';

import { createClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';

function getServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

export async function fetchAllImagesAction() {
  const client = getServiceClient();
  const { data, error } = await client
    .from('gallery_images')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return { success: false, data: [] as { id: number; category: string; url: string }[] };
  return { success: true, data: (data || []) as { id: number; category: string; url: string }[] };
}

export async function uploadImageAction(formData: FormData) {
  try {
    const file = formData.get('file') as File;
    const category = formData.get('category') as string;

    if (!file || !category) return { success: false, error: 'Campos obrigatórios ausentes.' };
    if (file.size > 2 * 1024 * 1024) return { success: false, error: 'A imagem não pode ultrapassar 2 MB.' };

    const client = getServiceClient();
    const fileName = `${Date.now()}_${file.name.replace(/[^a-z0-9.]/gi, '_')}`;
    const storageFolder = category === 'escritórios' ? 'escritorios' : category;
    const storagePath = `${storageFolder}/${fileName}`;

    const { error: uploadError } = await client.storage
      .from('gallery')
      .upload(storagePath, file, { cacheControl: '3600', upsert: false });

    if (uploadError) return { success: false, error: uploadError.message };

    const { data: { publicUrl } } = client.storage.from('gallery').getPublicUrl(storagePath);

    const { error: dbError } = await client.from('gallery_images').insert([{ category, url: publicUrl }]);

    if (dbError) return { success: false, error: dbError.message };

    revalidatePath('/');
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro inesperado ao subir a imagem.';
    return { success: false, error: message };
  }
}

export async function deleteImageAction(id: number, url: string) {
  try {
    const client = getServiceClient();

    const { data } = await client.from('gallery_images').delete().eq('id', id).select();
    if (!data || data.length === 0) {
      await client.from('gallery_images').delete().eq('url', url);
    }

    const path = url.split('/public/gallery/')[1];
    if (path) await client.storage.from('gallery').remove([path]);

    revalidatePath('/');
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro inesperado ao deletar a imagem.';
    return { success: false, error: message };
  }
}
