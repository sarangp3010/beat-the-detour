import {defineConfig} from 'vite';
export default defineConfig({base:'/admin/',root:new URL('.',import.meta.url).pathname,build:{outDir:'./dist'},server:{fs:{allow:[new URL('../../',import.meta.url).pathname]}}});
