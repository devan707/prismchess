import sys,io; sys.path.insert(0,'/mnt/project-files/prism-chess-cinematics'); from convert import read,save; from PIL import Image
j,b=read(sys.argv[1]); P=[b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']] for v in j['bufferViews']]
for im in j['images']:
    o=io.BytesIO(); Image.open(io.BytesIO(P[im['bufferView']])).convert('RGB').resize((1024,1024),Image.LANCZOS).save(o,'JPEG',quality=90); P[im['bufferView']]=o.getvalue(); im['mimeType']='image/jpeg'
save(sys.argv[2],j,P)
