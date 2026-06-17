'use client';

import dynamic from 'next/dynamic';

// 动态导入皮卡丘组件，禁用 SSR
const PixelPikachu = dynamic(() => import('./PixelPikachu'), {
  ssr: false,
  loading: () => null,
});

export default function PikachuProvider() {
  return <PixelPikachu />;
}
