import type { NextConfig } from 'next';
const nextConfig:NextConfig={
 output:'standalone',
 images:{
  formats:['image/avif','image/webp'],
  remotePatterns:[
   {protocol:'https',hostname:'**.supabase.co',pathname:'/storage/v1/object/public/**'},
   {protocol:'https',hostname:'images.pexels.com',pathname:'/photos/**'}
  ]
 },
 allowedDevOrigins:['*.e2b.app','*.run.app'],
 poweredByHeader:false,
 async headers(){return [{source:'/(.*)',headers:[
  {key:'X-Content-Type-Options',value:'nosniff'},
  {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
  {key:'Permissions-Policy',value:'camera=(), microphone=(self), geolocation=(self)'},
  {key:'Cross-Origin-Opener-Policy',value:'same-origin-allow-popups'}
 ]}]}
};
export default nextConfig;
