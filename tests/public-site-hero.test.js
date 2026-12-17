import { describe, expect, it } from 'vitest';

import {
  DEFAULT_PUBLIC_SITE_CONFIG,
  mergePublicSiteConfig,
} from '../frontend/src/lib/publicSiteDefaults.js';

describe('public site hero carousel configuration', () => {
  it('keeps saved slides with their captions', () => {
    const slides = [
      { image: 'https://example.com/one.jpg', eyebrow: 'Força', title: 'Primeiro', subtitle: 'A' },
      { image: 'https://example.com/two.jpg', eyebrow: 'Disciplina', title: 'Segundo', subtitle: 'B' },
    ];

    const config = mergePublicSiteConfig({ heroSlides: slides });

    expect(config.heroSlides).toEqual(slides);
  });

  it('builds a carousel from the legacy heroImage when slides are missing', () => {
    const config = mergePublicSiteConfig({
      heroImage: 'https://example.com/custom.jpg',
      heroTagline: 'A tua jornada começa aqui',
    });

    expect(config.heroSlides.length).toBeGreaterThan(1);
    expect(config.heroSlides[0]).toMatchObject({
      image: 'https://example.com/custom.jpg',
      title: 'A tua jornada começa aqui',
    });
    expect(config.heroSlides[1].image).not.toBe(config.heroSlides[0].image);
  });

  it('falls back to default slides and a safe interval when values are invalid', () => {
    const config = mergePublicSiteConfig({
      heroSlides: 'not-an-array',
      heroSlideInterval: 'invalid',
    });

    expect(config.heroSlides).toEqual(DEFAULT_PUBLIC_SITE_CONFIG.heroSlides);
    expect(config.heroSlideInterval).toBe(6000);
  });

  it('clamps the slide interval to the supported range', () => {
    expect(mergePublicSiteConfig({ heroSlideInterval: 100 }).heroSlideInterval).toBe(3000);
    expect(mergePublicSiteConfig({ heroSlideInterval: 99999 }).heroSlideInterval).toBe(15000);
  });

  it('normalizes service tags and about stats for the athletic layout', () => {
    const config = mergePublicSiteConfig({
      heroServiceTags: [' Força ', '', 'Cardio'],
      aboutStats: [{ value: '10+', label: 'Anos' }],
    });

    expect(config.heroServiceTags).toEqual(['Força', 'Cardio']);
    expect(config.aboutStats).toEqual([{ value: '10+', label: 'Anos' }]);
    expect(
      mergePublicSiteConfig({ heroServiceTags: null, aboutStats: null }).heroServiceTags
    ).toEqual(DEFAULT_PUBLIC_SITE_CONFIG.heroServiceTags);
  });
});
