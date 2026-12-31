// Room one with arrow slits in the walls. A slit shoots at whoever ends a turn first in its line; only the Warrior's shield, turned to it, stops the bolt.
// usage: slits map.txt [one|pairs|way r c dir ...] ; prints every slit (or pair) with: quickest, spots, stuck spots, quickest if the shield did nothing
#include <bits/stdc++.h>
using namespace std; vector<string> M; int R,C,n; vector<int> cr,cc; int id[20][20]; int DR[8]={-1,-1,0,1,1,1,0,-1},DC[8]={0,1,1,1,0,-1,-1,-1};
int gat[64]; bool goal[64]; int nb[64][8]; bool lit[64][64]; struct S{int c,g;}; vector<S> st; int start_[4]; struct Slit{int c,d;};
int mask(const int*p,int skip){int m=0;for(auto&s:st)for(int i=0;i<4;i++)if(i!=skip&&p[i]==s.c)m|=1<<s.g;return m;}
bool shot(const int*p,int face,const vector<Slit>&sl,bool shield){int g=mask(p,-1);for(auto&k:sl){int t=k.c;while(t>=0){if(gat[t]&&!(g>>gat[t]&1))break;int w=-1;for(int i=0;i<4;i++)if(p[i]==t)w=i;if(w>=0){int x=((k.d+4)%8-face+8)%8;if(!(shield&&w==0&&(x<=1||x==7)))return true;break;}t=nb[t][k.d];}}return false;}
struct Res{int best;size_t spots,stuck;vector<array<int,5>> way;};
template<class F> void nexts(const int*p,int face,F cb){bool occ[64]={0};for(int i=0;i<4;i++)occ[p[i]]=1;
 for(int i=0;i<4;i++){int s=p[i],g=mask(p,i);auto go=[&](int t,int d){int u=nb[t][d];return u<0||(gat[u]&&!(g>>gat[u]&1))?-1:u;};auto fr=[&](int t){return t>=0&&(!occ[t]||t==s);};
  auto add=[&](int t,int d){if(gat[t])return;int q[4]={p[0],p[1],p[2],p[3]};q[i]=t;if(!lit[q[2]][q[3]])return;cb(q,i==0?d:face);};
  if(i==0||i==3)for(int d=0;d<8;d++){int a=go(s,d);if(!fr(a))continue;add(a,d);for(int e=0;e<8;e++){int t=go(a,e);if(t<0)continue;if(t==s){if(i==0)add(s,e);continue;}if(fr(t))add(t,e);}}
  else if(i==1)for(int d=0;d<8;d++){int a=go(s,d);if(a<0)continue;if(fr(a))add(a,d);if(!(d&1)){int t=go(a,d);if(t>=0&&!occ[t])add(t,d);}}
  else{for(int d=0;d<8;d++)for(int t=s;;){t=go(t,d);if(t>=0&&!(d&1))t=go(t,d);if(t<0||occ[t])break;add(t,d);}for(int d=0;d<8;d+=2){int a=go(s,d);if(fr(a)&&a!=s)add(a,d);}}}}
Res solve(const vector<Slit>&sl,bool shield,bool path){size_t T=(size_t)n*n*n*n*8;vector<int> num(T,-1);vector<size_t> all;vector<int> from;vector<unsigned char> dep;auto key=[&](const int*p,int f){return ((((size_t)p[0]*n+p[1])*n+p[2])*n+p[3])*8+f;};auto dec=[&](size_t k,int*p){int f=k%8;k/=8;for(int i=3;i>=0;i--){p[i]=k%n;k/=n;}return f;};
 Res r{-1,0,0,{}};if(shot(start_,4,sl,shield))return r;all.push_back(key(start_,4));num[all[0]]=0;from.push_back(-1);dep.push_back(0);vector<vector<int>> back(1);vector<int> won;
 for(size_t i=0;i<all.size();i++){int p[4];int f=dec(all[i],p);if(goal[p[0]]&&goal[p[1]]&&goal[p[2]]&&goal[p[3]]){if(r.best<0){r.best=dep[i];if(path){for(int j=i;j>=0;j=from[j]){int q[4];int ff=dec(all[j],q);r.way.push_back({q[0],q[1],q[2],q[3],ff});}reverse(r.way.begin(),r.way.end());}}won.push_back(i);if(!shield)return r;continue;}
  nexts(p,f,[&](int*q,int ff){if(sl.empty()||!shield)ff=4;size_t k=key(q,ff);if(num[k]<0){if(shot(q,ff,sl,shield))return;num[k]=all.size();all.push_back(k);from.push_back(i);dep.push_back(dep[i]+1);back.emplace_back();}if(shield)back[num[k]].push_back(i);});}
 r.spots=all.size();vector<char> ok(all.size(),0);vector<int> q=won;for(int x:q)ok[x]=1;for(size_t a=0;a<q.size();a++)for(int j:back[q[a]])if(!ok[j]){ok[j]=1;q.push_back(j);}r.stuck=all.size()-q.size();return r;}
int main(int a,char**v){ifstream f(v[1]);string l;vector<string> tail;bool mp=true;while(getline(f,l)){if(l.empty()){mp=false;continue;}(mp?M:tail).push_back(l);}R=M.size();C=M[0].size();memset(id,-1,sizeof id);map<char,int> wh;
 for(int r=0;r<R;r++)for(int c=0;c<C;c++){char h=M[r][c];if(h=='#')continue;id[r][c]=n;cr.push_back(r);cc.push_back(c);gat[n]=isdigit(h)?h-'0':0;goal[n]=r==1;string o="HPWK";if(o.find(h)!=string::npos)start_[o.find(h)]=n;if(islower(h))wh[h]=n;n++;}
 for(auto&t:tail){stringstream s(t);char x;int g;s>>x>>g;st.push_back({wh[x],g});}
 static int sp[64][8];for(int i=0;i<n;i++)for(int d=0;d<8;d++){int r=cr[i]+DR[d],c=cc[i]+DC[d];int t=r>=0&&c>=0&&r<R&&c<C?id[r][c]:-1;sp[i][d]=t;nb[i][d]=t>=0&&!(d&1&&(gat[i]||gat[t]))?t:-1;}
 for(int s=0;s<n;s++){vector<int> D(n,99),q={s};D[s]=0;for(size_t i=0;i<q.size();i++)for(int d=0;d<8;d++){int t=sp[q[i]][d];if(t>=0&&D[t]==99){D[t]=D[q[i]]+1;q.push_back(t);}}for(int t=0;t<n;t++)lit[s][t]=D[t]<=2;}
 string mode=a>2?v[2]:"one";string AR="^>v<";vector<Slit> A;for(int i=0;i<n;i++)for(int d=0;d<8;d+=2)if(sp[i][(d+4)%8]<0&&!gat[i])A.push_back({i,d});
 auto nm=[&](Slit s){return to_string(cr[s.c])+" "+to_string(cc[s.c])+" "+string(1,AR[s.d/2]);};
 if(mode=="way"){vector<Slit> sl;for(int i=3;i+2<a;i+=3){int c=id[atoi(v[i])][atoi(v[i+1])];sl.push_back({c,(int)AR.find(v[i+2])*2});}Res r=solve(sl,true,true);printf("quickest %d spots %zu stuck %zu\n",r.best,r.spots,r.stuck);for(auto&w:r.way){for(int j=0;j<4;j++)printf("%c%d%d ","HPWK"[j],cr[w[j]],cc[w[j]]);printf("face %d up",w[4]);int g=mask(w.data(),-1);for(int x=1;x<10;x++)if(g>>x&1)printf("%d",x);puts("");}return 0;}
 vector<vector<Slit>> jobs={{}};for(auto&x:A)jobs.push_back({x});if(mode=="pairs"){jobs.clear();for(size_t i=0;i<A.size();i++)for(size_t j=i+1;j<A.size();j++)jobs.push_back({A[i],A[j]});}
 atomic<size_t> k{0};mutex mu;auto t0=chrono::steady_clock::now();auto work=[&]{for(;;){size_t i=k++;if(i>=jobs.size()||chrono::steady_clock::now()-t0>chrono::seconds(48))return;Res r=solve(jobs[i],true,false);if(r.best<0)continue;Res z=solve(jobs[i],false,false);lock_guard<mutex> g(mu);string s;for(auto&x:jobs[i])s+=nm(x)+"  ";printf("%-18s quickest %d spots %zu stuck %zu | no shield %d\n",s.c_str(),r.best,r.spots,r.stuck,z.best);fflush(stdout);}};vector<thread> th;for(int i=0;i<4;i++)th.emplace_back(work);for(auto&t:th)t.join();fprintf(stderr,"%zu of %zu\n",min((size_t)k,jobs.size()),jobs.size());}
