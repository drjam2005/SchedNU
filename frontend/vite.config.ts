import {defineConfig} from 'vite'
import tailwindcss from '@tailwindcss/vite'
import planner from './planner.mjs'
const local = {host:'127.0.0.1', cors:false}
export default defineConfig({plugins:[planner,tailwindcss()], server:local, preview:local})
