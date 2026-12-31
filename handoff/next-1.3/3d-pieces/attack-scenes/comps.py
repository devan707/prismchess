import sys,numpy as np; sys.path.insert(0,'/mnt/project-files/prism-chess-cinematics'); from convert import read; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
def load(f):
    j,b=read(f); pr=j['meshes'][0]['primitives'][0]
    def arr(i,t,k): a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; return np.frombuffer(b,t,a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
    return j,b,arr(pr['attributes']['POSITION'],'f4',3),arr(pr['indices'],'u4',1).reshape(-1,3)
def comps(P,I):
    _,w=np.unique(np.round(P*20000),axis=0,return_inverse=True); w=w.ravel(); J=w[I]; n=w.max()+1; g=coo_matrix((np.ones(len(J)*2),(np.r_[J[:,0],J[:,1]],np.r_[J[:,1],J[:,2]])),(n,n)); k,l=cc(g,False); return l[w]
if __name__=='__main__':
    j,b,P,I=load(sys.argv[1]); L=comps(P,I); 
    for c in np.unique(L): q=P[L==c]; print(c,len(q),q.min(0).round(3),q.max(0).round(3))
