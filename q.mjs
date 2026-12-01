import {PrismaClient} from '@prisma/client'
const d=new PrismaClient()
const r=await d.$queryRawUnsafe(`select name,"normalizedName",slug,extension,category,"createdAt" from public."Domain" order by "createdAt" desc limit 6`)
console.log(r)
const all=await d.$queryRawUnsafe(`select name from public."Domain"`)
console.log(all.length)
import fs from 'fs'; fs.writeFileSync('/tmp/live_names.json',JSON.stringify(all.map(x=>x.name)))
await d.$disconnect()
