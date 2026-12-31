import fs from 'fs';import {build} from './page.mjs';const [,,id='the-gate',name='The Gate',out='/tmp/gate.html']=process.argv;fs.writeFileSync(out,build(id,name));
