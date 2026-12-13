'use server';

import { createClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { extractYouTubeId, type GalleryVideo } from '@/lib/youtube';
import { fetchGa4UtmReport, type Ga4ReportResult } from '@/services/ga4';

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

export async function fetchAllVideosAction() {
  const client = getServiceClient();
  const { data, error } = await client
    .from('gallery_videos')
    .select('id, youtube_id, title')
    .order('created_at', { ascending: false });

  if (error) return { success: false, data: [] as GalleryVideo[], error: error.message };
  return { success: true, data: (data || []) as GalleryVideo[] };
}

async function fetchYouTubeTitle(youtubeId: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${youtubeId}&format=json`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { title?: unknown };
    return typeof json.title === 'string' && json.title.trim() ? json.title.trim() : null;
  } catch {
    return null;
  }
}

export async function addVideoAction(url: string, title?: string) {
  try {
    const youtubeId = extractYouTubeId(url);
    if (!youtubeId) {
      return { success: false, error: 'URL do YouTube inválida. Cole um link watch, youtu.be ou shorts.' };
    }

    const finalTitle = title?.trim() || (await fetchYouTubeTitle(youtubeId));

    const client = getServiceClient();
    const { error } = await client
      .from('gallery_videos')
      .insert([{ youtube_id: youtubeId, title: finalTitle }]);

    if (error) return { success: false, error: error.message };

    revalidatePath('/');
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro inesperado ao adicionar vídeo.';
    return { success: false, error: message };
  }
}

export async function deleteVideoAction(id: number) {
  try {
    const client = getServiceClient();
    const { error } = await client.from('gallery_videos').delete().eq('id', id);
    if (error) return { success: false, error: error.message };

    revalidatePath('/');
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro inesperado ao deletar o vídeo.';
    return { success: false, error: message };
  }
}

export type UtmVisit = {
  id: number;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer: string | null;
  path: string | null;
  created_at: string;
};

export type UtmGroupRow = {
  source: string;
  medium: string;
  campaign: string;
  visits: number;
};

export type UtmMetricsResponse = {
  supabase: {
    error?: string;
    totalVisits: number;
    withUtm: number;
    topSource: string;
    topCampaign: string;
    groups: UtmGroupRow[];
    recent: UtmVisit[];
  };
  ga4: Ga4ReportResult;
};

export async function fetchUtmMetricsAction(days: 7 | 30 | 0 = 30): Promise<UtmMetricsResponse> {
  const client = getServiceClient();

  let query = client
    .from('utm_visits')
    .select('id, utm_source, utm_medium, utm_campaign, utm_content, utm_term, referrer, path, created_at')
    .order('created_at', { ascending: false })
    .limit(2000);

  if (days > 0) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    query = query.gte('created_at', since);
  }

  const [{ data, error }, ga4] = await Promise.all([query, fetchGa4UtmReport(days)]);

  if (error) {
    return {
      supabase: {
        error: error.message,
        totalVisits: 0,
        withUtm: 0,
        topSource: '-',
        topCampaign: '-',
        groups: [],
        recent: [],
      },
      ga4,
    };
  }

  const visits = (data || []) as UtmVisit[];
  const groupMap = new Map<string, UtmGroupRow>();
  const sourceCount = new Map<string, number>();
  const campaignCount = new Map<string, number>();
  let withUtm = 0;

  for (const v of visits) {
    const hasUtm = Boolean(v.utm_source || v.utm_medium || v.utm_campaign || v.utm_content || v.utm_term);
    if (hasUtm) withUtm++;

    const source = v.utm_source || '(direto)';
    const medium = v.utm_medium || '-';
    const campaign = v.utm_campaign || '-';
    const key = `${source}|${medium}|${campaign}`;

    const existing = groupMap.get(key);
    if (existing) existing.visits++;
    else groupMap.set(key, { source, medium, campaign, visits: 1 });

    sourceCount.set(source, (sourceCount.get(source) || 0) + 1);
    if (v.utm_campaign) {
      campaignCount.set(v.utm_campaign, (campaignCount.get(v.utm_campaign) || 0) + 1);
    }
  }

  const topOf = (map: Map<string, number>) => {
    let best = '-';
    let max = 0;
    for (const [k, count] of map) {
      if (count > max) {
        best = k;
        max = count;
      }
    }
    return best;
  };

  const groups = Array.from(groupMap.values()).sort((a, b) => b.visits - a.visits);

  return {
    supabase: {
      totalVisits: visits.length,
      withUtm,
      topSource: topOf(sourceCount),
      topCampaign: topOf(campaignCount),
      groups,
      recent: visits.slice(0, 20),
    },
    ga4,
  };
}
