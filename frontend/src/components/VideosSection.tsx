'use client';

import { useState } from 'react';
import { Play } from 'lucide-react';
import { getYouTubeEmbedUrl, getYouTubeThumbnail, type GalleryVideo } from '@/lib/youtube';

interface VideosSectionProps {
  videos: GalleryVideo[];
}

export default function VideosSection({ videos }: VideosSectionProps) {
  const [playingId, setPlayingId] = useState<number | null>(null);

  if (videos.length === 0) return null;

  return (
    <section id="videos" className="scroll-mt-20 py-16 md:py-24 bg-white border-b border-gray-100">
      <div className="container mx-auto px-6">
        <div className="max-w-2xl space-y-4 mb-12 md:mb-16">
          <h2 className="text-3xl md:text-5xl font-black font-heading text-primary uppercase tracking-tighter">
            Nossos <span className="text-accent underline decoration-4 underline-offset-8">Vídeos.</span>
          </h2>
          <p className="text-gray-500 font-body text-base md:text-lg max-w-prose">
            Acompanhe de perto a qualidade e o cuidado em cada montagem.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {videos.map((video) => {
            const isPlaying = playingId === video.id;
            return (
              <div
                key={video.id}
                className="bg-gray-50 rounded-2xl overflow-hidden shadow-md border border-gray-100 flex flex-col"
              >
                <div className="relative aspect-video bg-black">
                  {isPlaying ? (
                    <iframe
                      src={getYouTubeEmbedUrl(video.youtube_id)}
                      title={video.title || 'Vídeo Marcos Montador'}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPlayingId(video.id)}
                      aria-label={`Reproduzir ${video.title || 'vídeo'}`}
                      className="group relative w-full h-full block cursor-pointer"
                    >
                      <img
                        src={getYouTubeThumbnail(video.youtube_id)}
                        alt={video.title || 'Vídeo Marcos Montador'}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute inset-0 bg-black/30 group-hover:bg-black/45 transition-colors flex items-center justify-center">
                        <span className="w-16 h-16 rounded-full bg-accent text-primary flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                          <Play size={28} fill="currentColor" className="ml-1" />
                        </span>
                      </span>
                    </button>
                  )}
                </div>
                {video.title && (
                  <p className="p-4 text-sm md:text-base font-bold text-primary font-body line-clamp-2">
                    {video.title}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
