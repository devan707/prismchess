// Practice games for The Castle. Not the game's own engine: a small copy of its moves (see frame/engine.js) with the one new rule in it.
// The king and queen obey whichever prism is closer. Heroes 0 Warrior, 1 princess, 2 Wizard. 3 king, 4 queen, 5 brother, 6.. soldiers.
#include <bits/stdc++.h>
using namespace std; typedef int8_t i8;
const int DR[8]={-1,-1,0,1,1,1,0,-1},DC[8]={0,1,1,1,0,-1,-1,-1};
vector<string> ONE={"###D#####",".........","..#...#..",".........","....#....",".........","##.###.##",".........","..#...#..","....#....",".#.....#.",".........","####.####","##.....##","....#....","##.....##",".........","##..#..##","##.....##","####E####"};
vector<string> SHORT={"###D#####",".........","..#...#..",".........","....#....",".........","##.###.##","##.....##","....#....","##.....##",".........","##..#..##","##.....##","####E####"};
vector<string> TWO={"#####T#####","...........",".#.......#.","...........","...#...#...","...........",".#.......#.","...........","...#...#...","...........",".#.......#.","...........","#####D#####"};
vector<string> ROOF={"..#...#..",".........","#...#...#",".........","..#...#..",".........","#...#...#",".........","..#...#.."},ROOF2={"##.....##","#.......#",".........","...#.#...",".........","...#.#...",".........","#.......#","##.....##"};
map<string,double> O; double opt(const string&k,double d){auto i=O.find(k);return i==O.end()?d:i->second;}
int W,H,N,part,DOOR=-1; bool op[256]; int nb[256][8]; uint8_t dist_[256][256]; uint8_t see_[256][256]; int darkR,darkC; vector<int> cells;
int HP,LEASH,RULE,BOOTS,BOW,CRYSTAL,BURST,RESTRIKE,THRONE,MARGIN,SEAT,HOLD,FREEZE,ROOK,BOSS,HOMEW,FLEE,QN,IMM,RE,AGG,BMOVE,BIRDS,FLY,SLOW,SWOOP; // BIRDS 1: the hawk (6), 2: the raven (7) too
struct S{i8 x; int16_t pos[14]; i8 stun[14]; uint8_t face,turn,rest,hp,out,n,hold,imm; int16_t at[256];};
struct M{i8 p,h1,h2,type,dir;int16_t to;}; // h1,h2: whom it takes or strikes on the way. type 1: the burst, 2: a shot
int R_(int s){return s/W;} int C_(int s){return s%W;}
void load(){auto&m=part==1?(opt("short",0)?SHORT:ONE):BOSS?(opt("roof",1)==2?ROOF2:ROOF):TWO;H=m.size();W=m[0].size();N=W*H;cells.clear();DOOR=-1;for(int s=0;s<N;s++){char c=m[s/W][s%W];op[s]=part==1?(c!='#'&&c!='E'):(c=='.');if(part==1&&c=='D')DOOR=s;if(op[s])cells.push_back(s);}
 for(int s=0;s<N;s++)for(int d=0;d<8;d++){int r=s/W+DR[d],c=s%W+DC[d];nb[s][d]=(op[s]&&r>=0&&c>=0&&r<H&&c<W&&op[r*W+c])?r*W+c:-1;}
 memset(dist_,30,sizeof dist_);memset(see_,0,sizeof see_);
 for(int s:cells){auto*D=dist_[s];D[s]=0;vector<int>q{s};for(size_t i=0;i<q.size();i++)for(int d=0;d<8;d++){int t=nb[q[i]][d];if(t>=0&&D[t]==30){D[t]=D[q[i]]+1;q.push_back(t);}}
  for(int t:cells){int r=s/W,c=s%W,dr=t/W-r,dc=t%W-c;bool cl=true;for(int i=1;i<40&&cl;i++){double y=r+dr*i/40.,x=c+dc*i/40.;int a=lround(y),b=lround(x);if(fabs(y-a)<=.46&&fabs(x-b)<=.46&&!op[a*W+b])cl=false;}see_[s][t]=cl?1:0;}}
 darkR=opt("dark",-2);darkC=3;THRONE=BOSS?4*W+4:1*W+5;}
int gap(int a,int b){return max(abs(R_(a)-R_(b)),abs(C_(a)-C_(b)));}
/** Whose is he? 1 yours, -1 the brother's, 0 nobody's. */
int who(const S&g,int p){if(p<3)return 1;if(BIRDS&&p==6)return g.pos[p]<0?0:1;if(p>=5)return-1;int s=g.pos[p];if(s<0)return 0;
 if(g.pos[2]<0)return-1;int z=g.pos[2];
 if(RULE==1)return see_[z][s]?1:-1; // yours while the Wizard has a clear line to him
 if(RULE==2){bool a=see_[z][s],b=g.pos[5]>=0&&see_[g.pos[5]][s];if(a!=b)return a?1:-1;} // seen by one prism only: his. By both or neither: the closer one
 int lr=R_(z)-R_(s),lc=C_(z)-C_(s),dr,dc;if(g.pos[5]>=0){dr=R_(g.pos[5])-R_(s);dc=C_(g.pos[5])-C_(s);}else{dr=darkR-R_(s);dc=darkC-C_(s);}
 int x=dr*dr+dc*dc-lr*lr-lc*lc;return x>0?1:x<0?-1:0;}
bool shield(const S&g,int t,int d){int x=((d+4)%8-g.face+8)%8;return g.at[t]==0&&(x<=1||x==7);}
struct Gen{const S&g;M*out;int n=0;int side;int w[14];bool caps;
 Gen(const S&g,M*o,bool c):g(g),out(o),caps(c){side=g.turn?-1:1;for(int p=0;p<g.n;p++)w[p]=g.pos[p]<0?0:who(g,p);}
 /** Can somebody of this side come onto t in direction d? 0 no, 1 empty, 2 takes a piece and stands there, 3 strikes somebody who only goes down on a knee. */
 int land(int t,int d,int self){if(t<0)return 0;if(t==DOOR&&(side<0||self>2))return 0;int q=g.at[t];if(q<0||q==self)return 1;if(q==5&&g.imm)return 0;if(w[q]!=-side)return 0;
  if(BIRDS&&q>=6)return 2;if(side<0){if(q<3)return shield(g,t,d)?0:2;}else if(q>=6)return 2;if(g.stun[q]&&!RESTRIKE&&(q!=5||FLEE||BOSS))return 0;return 3;}
 void add(int p,int to,int h1,int h2,int ty,int d){if(caps&&h1<0&&h2<0&&ty!=3&&!(ty==0&&to==DOOR))return;out[n++]={(i8)p,(i8)h1,(i8)h2,(i8)ty,(i8)d,(int16_t)to};}
 void run(){for(int p=0;p<g.n;p++)if(g.pos[p]>=0&&w[p]==side&&!g.stun[p])from(p);
  if(side>0&&!caps&&BURST&&g.pos[2]>=0&&!g.rest){int z=g.pos[2];for(int q=3;q<g.n;q++)if((q!=5||FREEZE)&&g.pos[q]>=0&&w[q]<0&&!g.stun[q]&&see_[z][g.pos[q]]&&gap(z,g.pos[q])<=4){add(2,z,-1,-1,1,0);break;}}}
 bool slow(int p){if(!BIRDS||!SLOW)return false;int b=side>0?7:6;return g.pos[b]>=0&&!g.stun[b]&&gap(g.pos[p],g.pos[b])==1;}
 void bird(int p){int s=g.pos[p],r=R_(s),c=C_(s);for(int t:cells){if(t==s||gap(s,t)>FLY)continue;int dr=abs(R_(t)-r),dc=abs(C_(t)-c);if(SWOOP>1&&dr&&dc&&dr!=dc)continue;int q=g.at[t];if(q<0)add(p,t,-1,-1,0,0);else if(q>=6&&w[q]==-side)add(p,t,q,-1,0,0);else if(SWOOP&&q<6&&w[q]==-side&&!g.stun[q]&&!g.hold)add(p,s,q,-1,4,0);}}
 void from(int p){int s=g.pos[p];if(BIRDS&&p>=6){bird(p);return;}
  if(slow(p)){if(p==3&&SEAT&&side>0&&!QN&&(s==THRONE||s==THRONE-1||s==THRONE+1))add(3,s,5,-1,3,0);
   for(int d=0;d<8;d++){if(((p==5&&(!BOSS||BMOVE))||(p==2&&!ROOK&&!CRYSTAL))&&!(d&1))continue;int a=nb[s][d];if(p==5&&a>=0&&LEASH&&gap(a,THRONE)>LEASH)continue;int x=land(a,d,p);if(x)add(p,x==3?s:a,x>1?g.at[a]:-1,-1,0,d);}return;}
  if(p==3&&SEAT&&side>0&&(!QN||(g.pos[4]>=0&&w[4]>0&&(QN==1||(!g.stun[4]&&gap(g.pos[4],THRONE)<=2))))){auto by=[](int t){return t==THRONE||t==THRONE-1||t==THRONE+1;};if(by(s))add(3,s,-1,-1,3,0);else for(int d=0;d<8;d++){int a=nb[s][d];if(a>=0&&by(a)&&land(a,d,p)==1){add(3,a,-1,-1,3,0);break;}}}
  if(p==0||p==3){for(int d=0;d<8;d++){int a=nb[s][d],x=land(a,d,p);if(!x)continue;if(x==3){add(p,s,g.at[a],-1,0,p==0?d:0);continue;}int h=x==2?g.at[a]:-1;add(p,a,h,-1,0,d);if(a==DOOR)continue;
     for(int e=0;e<8;e++){int t=nb[a][e];if(t<0)continue;if(t==s){if(p==0||h>=0)add(p,s,h,-1,0,e);continue;}int y=land(t,e,p);if(!y)continue;if(y==3){add(p,a,h>=0?h:g.at[t],h>=0?g.at[t]:-1,0,e);continue;}int k=y==2?g.at[t]:-1;add(p,t,h>=0?h:k,h>=0?k:-1,0,e);}}
    if(p==0&&BOOTS)for(int a:cells){int r=abs(R_(a)-R_(s)),c=abs(C_(a)-C_(s));if(r*c!=2)continue;int d=R_(a)<R_(s)?(C_(a)<C_(s)?7:1):(C_(a)<C_(s)?5:3),x=land(a,d,p);if(x==1||x==2)add(p,a,x==2?g.at[a]:-1,-1,0,d);else if(x==3)add(p,s,g.at[a],-1,0,d);}}
  else if(p==1){for(int d=0;d<8;d++){int a=nb[s][d],x=land(a,d,p);if(x)add(p,x==3?s:a,x>1?g.at[a]:-1,-1,0,d);if(a<0)continue;if(d&1||BOW){int t=a;for(int i=0;i<2;i++){t=nb[t][d];if(t<0)break;if(g.at[t]>=0&&land(t,d,p)>1)add(p,s,g.at[t],-1,2,d);}}if(!(d&1)){int t=nb[a][d];if(land(t,d,p)==1&&t>=0)add(p,t,-1,-1,0,d);}}}
  else if(p==4||(p==5&&BOSS&&!BMOVE)){for(int d=0;d<8;d++){int last=s;for(int t=nb[s][d];t>=0;t=nb[t][d]){int x=land(t,d,p);if(!x)break;if(x==3){add(p,last,g.at[t],-1,0,d);break;}add(p,t,x==2?g.at[t]:-1,-1,0,d);if(x!=1)break;last=t;}}}
  else if(p==2||p==5){for(int d=0;d<8;d++){int t=s,last=s;for(;;){t=nb[t][d];if(t<0)break;if(!(d&1)&&!(p==2&&ROOK)){t=nb[t][d];if(t<0)break;}if(p==5&&LEASH&&gap(t,THRONE)>LEASH)break;int x=land(t,d,p);if(!x)break;if(x==3){add(p,last,g.at[t],-1,0,d);break;}add(p,t,x==2?g.at[t]:-1,-1,0,d);if(x!=1)break;last=t;}}
    if(p==2&&CRYSTAL)for(int d=0;d<8;d+=2){int a=nb[s][d],x=land(a,d,p);if(x)add(p,x==3?s:a,x>1?g.at[a]:-1,-1,0,d);}}
  else for(int d=0;d<8;d++){int a=nb[s][d],x=land(a,d,p);if(d&1?x==2:x==1)add(p,a,x==2?g.at[a]:-1,-1,0,d);else if((d&1)&&x==3)add(p,s,g.at[a],-1,0,d);}
 }};
int opt_stag=2;
void home(S&g,int b){int o=b==6?1:5;g.at[g.pos[b]]=-1;g.pos[b]=-1;if(g.pos[o]<0)return;int best=-1,k=99;for(int t:cells)if(g.at[t]<0){int x=gap(t,g.pos[o])*4+(R_(t)!=R_(g.pos[o]))+(C_(t)!=C_(g.pos[o]));if(x<k){k=x;best=t;}}g.pos[b]=best;g.at[best]=b;}
void hit(S&g,int q,int side){if(q<0)return;if(BIRDS&&q>=6)return;if(q==5){if(g.hp)g.hp--;if(IMM&&!RE)g.imm=1;if(RE){int best=-1,k=-1;for(int t:cells)if(g.at[t]<0&&(R_(t)+C_(t)-R_(g.pos[5])-C_(g.pos[5]))%2==0){int x=99;for(int p=0;p<3;p++)if(g.pos[p]>=0)x=min(x,gap(t,g.pos[p]));if(x>k){k=x;best=t;}}if(best>=0){g.at[g.pos[5]]=-1;g.pos[5]=best;g.at[best]=5;}}else if(FLEE)g.stun[5]=FLEE;else if(BOSS)g.stun[5]=opt_stag;return;}if(q==3||q==4){g.stun[q]=side>0?2:3;return;}g.at[g.pos[q]]=-1;g.pos[q]=-1;}
void play(S&g,const M&m){int side=g.turn?-1:1;if(m.type==3)g.hp=0;if(side<0&&(m.p==5||(!g.stun[5]&&m.p<0)))g.imm=0;if(m.type==1){int z=g.pos[2];for(int q=3;q<g.n;q++)if((q!=5||FREEZE)&&g.pos[q]>=0&&who(g,q)<0&&see_[z][g.pos[q]]&&gap(z,g.pos[q])<=4)g.stun[q]=max<int>(g.stun[q],q==5?FREEZE:2);g.rest=11;}
 else if(m.p>=0){int f=g.pos[m.p];if(m.type!=4)hit(g,m.h1,side),hit(g,m.h2,side);int hb=BIRDS?(m.h1>=6?m.h1:m.h2>=6?m.h2:-1):-1;if(m.type==4){g.stun[m.h1]=SWOOP==3?3:2;}if(m.to!=f){g.at[f]=-1;if(m.to==DOOR&&part==1){g.pos[m.p]=-1;g.out|=1<<m.p;}else{g.at[m.to]=m.p;g.pos[m.p]=m.to;}}if(hb>=0){if(g.pos[hb]==m.to){g.pos[hb]=-1;int o=hb==6?1:5;int best=-1,k=99;if(g.pos[o]>=0)for(int t:cells)if(g.at[t]<0){int x=gap(t,g.pos[o])*4+(R_(t)!=R_(g.pos[o]))+(C_(t)!=C_(g.pos[o]));if(x<k){k=x;best=t;}}if(best>=0){g.pos[hb]=best;g.at[best]=hb;}}else home(g,hb);}if(m.p==0&&m.type==0)g.face=m.dir;}
 if(g.turn){for(int p=0;p<g.n;p++)if(g.stun[p])g.stun[p]--;if(g.rest)g.rest--;if(HOLD){if(g.pos[2]>=0&&who(g,3)>0&&who(g,4)>0){if(++g.hold>=HOLD)g.hp=0;}else g.hold=0;}}g.turn^=1;}
bool dais(int s){return s>=0&&R_(s)==1&&C_(s)>=4&&C_(s)<=6;}int ANY=0;int over(const S&g){if(HOMEW&&g.pos[2]>=0&&dais(g.pos[3])&&dais(g.pos[4])&&who(g,3)>0&&who(g,4)>0)return 1;if(part==2)return!g.hp?1:g.pos[2]<0||(ANY&&(g.pos[0]<0||g.pos[1]<0))?-1:0;if(g.out==7)return 1;for(int p=0;p<3;p++)if(g.pos[p]<0&&!(g.out>>p&1))return-1;return 0;}
double opt_hold=60;int VQ=140,VK=80;
int score(const S&g){int v=0;static const int WO[3]={320,300,300};
 for(int p=0;p<3;p++)if(g.pos[p]>=0)v+=WO[p];if(BURST&&!g.rest)v+=25;
 for(int p=3;p<=4;p++)if(g.pos[p]>=0){int o=who(g,p);v+=o*(p==4?VQ:VK)*(g.stun[p]?1:2)/2;}
 if(part==2){int b=g.pos[5];v-=g.hp*200;if(AGG&&g.pos[2]>=0)v+=dist_[b][g.pos[2]]*AGG;if(HOLD)v+=g.hold*int(opt_hold);if(HOMEW)for(int p=3;p<5;p++)v-=dist_[g.pos[p]][THRONE]*(who(g,p)>0?HOMEW:4);if(QN&&who(g,4)>0)v-=dist_[g.pos[4]][THRONE]*(QN-1)*6;if(SEAT&&who(g,3)>0)v+=(12-dist_[g.pos[3]][THRONE])*12;for(int p=0;p<5;p++){if(p==2||g.pos[p]<0)continue;int o=who(g,p);if(o>0)v-=dist_[g.pos[p]][b]*6;else if(o<0)v+=dist_[g.pos[p]][g.pos[2]]*5;}
  if(BIRDS){if(g.pos[6]>=0)v-=gap(g.pos[6],b)*5+(gap(g.pos[6],b)==1?0:SLOW*25);if(g.n>7&&g.pos[7]>=0&&g.pos[2]>=0)v+=gap(g.pos[7],g.pos[2])*5+(gap(g.pos[7],g.pos[2])==1?0:SLOW*25);}else for(int q=6;q<g.n;q++)if(g.pos[q]>=0){v-=55;int d=30;for(int p=0;p<3;p++)if(g.pos[p]>=0)d=min<int>(d,dist_[g.pos[q]][g.pos[p]]);v+=d*5;}}
 else{for(int p=0;p<3;p++)if(g.out>>p&1)v+=260+WO[p];else if(g.pos[p]>=0)v-=dist_[g.pos[p]][DOOR]*22;for(int q=6;q<g.n;q++)if(g.pos[q]>=0){v-=55;int d=30;for(int p=0;p<3;p++)if(g.pos[p]>=0)d=min<int>(d,dist_[g.pos[q]][g.pos[p]]);v+=d*5;}
  if(g.pos[4]>=0&&who(g,4)<0){int d=30;for(int p=0;p<3;p++)if(g.pos[p]>=0)d=min<int>(d,dist_[g.pos[4]][g.pos[p]]);v+=d*4+dist_[g.pos[4]][DOOR]*5;}}
 return v;}
const int WIN=100000;long nodes;int hist_[14][256];
int gain(const M&m){auto v=[](int q){return q<0?0:q==5?5000:q==2?4000:q<2?700:q==4?300:q==3?250:455;};if(BIRDS&&(m.h1>=6||m.type==4))return 60;return v(m.h1)+v(m.h2)+(m.to==DOOR&&part==1?600:0)+(m.type==1?150:m.type==3?9000:0);}
void order(M*l,int n){int k[400];for(int i=0;i<n;i++)k[i]=gain(l[i])*1000+min(hist_[l[i].p][l[i].to],900000);for(int i=1;i<n;i++){M m=l[i];int x=k[i],j=i;while(j&&k[j-1]<x){l[j]=l[j-1];k[j]=k[j-1];j--;}l[j]=m;k[j]=x;}}
int quiet(const S&g,int a,int b,int ply,int left){nodes++;int o=over(g);if(o)return(g.turn?-o:o)*(WIN-ply);int v=g.turn?-score(g):score(g);if(v>=b||!left)return v;a=max(a,v);M l[400];Gen G(g,l,true);G.run();order(l,G.n);int best=v;for(int i=0;i<G.n;i++){S z=g;play(z,l[i]);int x=-quiet(z,-b,-a,ply+1,left-1);if(x>best){best=x;a=max(a,x);if(a>=b)break;}}return best;}
int search(const S&g,int d,int a,int b,int ply){int o=over(g);if(o)return(g.turn?-o:o)*(WIN-ply);if(d<=0)return quiet(g,a,b,ply,4);nodes++;M l[400];Gen G(g,l,false);G.run();if(!G.n){S z=g;M w{-1,-1,-1,0,0,0};play(z,w);return-search(z,d-1,-b,-a,ply+1);}order(l,G.n);int best=-1e9;
 for(int i=0;i<G.n;i++){S z=g;play(z,l[i]);int x;if(!i)x=-search(z,d-1,-b,-a,ply+1);else{x=-search(z,d-1,-a-1,-a,ply+1);if(x>a&&x<b)x=-search(z,d-1,-b,-a,ply+1);}if(x>best){best=x;a=max(a,x);if(a>=b){if(!gain(l[i]))hist_[l[i].p][l[i].to]+=d*d;break;}}}return best;}
string key(const S&g){string k((char*)g.pos,sizeof g.pos);k.append((char*)g.stun,sizeof g.stun);k+=(char)g.turn;return k;}
struct P{int depth,slack;};mt19937_64 rng;
M think(const S&g,P w,map<string,int>&seen){M l[400];Gen G(g,l,false);G.run();if(!G.n)return{-1,-1,-1,0,0,0};memset(hist_,0,sizeof hist_);order(l,G.n);vector<pair<int,M>>v;for(int i=0;i<G.n;i++)v.push_back({0,l[i]});
 for(int d=1;d<=w.depth;d++){int a=-1e9;for(auto&x:v){S z=g;play(z,x.second);int pen=45*(seen.count(key(z))?seen[key(z)]:0);int lo=a<-9e8?-1e9:a-w.slack-1;x.first=-search(z,d-1,-1e9,a<-9e8?1e9:-lo,1)-pen;a=max(a,x.first);}stable_sort(v.begin(),v.end(),[](auto&p,auto&q){return p.first>q.first;});if(abs(v[0].first)>WIN-100)break;}
 int top=v[0].first;vector<pair<double,M>>ok;double sum=0;for(auto&x:v)if(x.first>=top-w.slack){double o=w.slack?exp((x.first-top)*2.5/w.slack):1;ok.push_back({o,x.second});sum+=o;}double r=uniform_real_distribution<>(0,sum)(rng);for(auto&x:ok)if((r-=x.first)<=0)return x.second;return ok[0].second;}
S start(int men){S g;memset(&g,0,sizeof g);fill(g.at,g.at+256,-1);fill(g.pos,g.pos+14,-1);g.n=6;g.hp=HP;auto put=[&](int p,int r,int c){g.pos[p]=r*W+c;g.at[r*W+c]=p;};
 if(BOSS){int w=opt("wz",0);put(0,7,4);put(1,7,6);put(2,7,2+w);put(5,1,4);g.n=6;if(BIRDS){put(6,7,7);g.n=7;if(BIRDS>1){put(7,1,5);g.n=8;}}}
 else if(part==2){put(0,7,4);put(1,8,6);if(ROOK)put(2,9,4);else put(2,8,5);put(3,11,5);put(4,1,6);put(5,1,5);int m[8][2]={{4,2},{4,8},{3,5},{5,5},{6,2},{6,8},{2,3},{2,7}};if(BIRDS){put(6,8,7);g.n=7;if(BIRDS>1){put(7,2,7);g.n=8;}}else for(int i=0;i<men;i++){put(6+i,m[i][0],m[i][1]);g.n++;}}
 else{int b=H-2;put(0,b,4);put(1,b,5);put(2,b,3);put(4,4,2);int m[8][2]={{2,5},{5,6},{H==14?3:7,H==14?7:3},{H==14?5:8,H==14?1:7},{10,2},{11,6},{3,1},{7,8}};for(int i=0;i<men;i++){put(6+i,m[i][0],m[i][1]);g.n++;}}return g;}
void draw(const S&g){const char*L="WAZKQBHRssssss";for(int r=0;r<H;r++){for(int c=0;c<W;c++){int s=r*W+c;if(!op[s]){putchar('#');continue;}int p=g.at[s];char x=p>=0?L[p]:'.';if((p==3||p==4)&&who(g,p)<0)x=tolower(x);putchar(x);}puts("");}printf("stun K%d Q%d rest %d face %d\n",g.stun[3],g.stun[4],g.rest,g.face);}
int main(int c,char**v){for(int i=1;i<c;i++){string a=v[i];auto e=a.find('=');O[a.substr(0,e)]=stod(a.substr(e+1));}
 part=opt("part",2);BOSS=opt("boss",0);HP=opt("hp",1);LEASH=opt("leash",0);RULE=opt("rule",0);BOOTS=opt("boots",0);BOW=opt("bow",0);CRYSTAL=opt("crystal",0);BURST=opt("burst",1);RESTRIKE=opt("restrike",0);ANY=opt("any",0);SEAT=opt("seat",0);HOLD=opt("hold",0);FREEZE=opt("freeze",0);ROOK=opt("rook",0);HOMEW=opt("home",0);FLEE=opt("flee",0);IMM=opt("imm",1);RE=opt("re",0);AGG=opt("agg",0);opt_stag=opt("stag",2);QN=opt("qn",0);BMOVE=opt("bmove",0);BIRDS=opt("birds",0);FLY=opt("fly",3);SLOW=opt("slow",1);SWOOP=opt("swoop",0);load();rng.seed(opt("seed",1));
 P me{(int)opt("hd",2),(int)opt("hs",40)},foe{(int)opt("fd",2),(int)opt("fs",40)};int n=opt("n",40),cap=opt("cap",120),men=opt("men",part==1?5:0),show=opt("show",0);
 int win=0,lose=0,stall=0;vector<int>T,TW;double sw[2]={},mv[2][2]={},own[2]={},lost2=0,bursts=0,kn=0,adjQ=0,tt=0;map<string,int>by,heroMoves;
 for(int i=0;i<n;i++){S g=start(men);map<string,int>seen;int t=0,pw[2]={who(g,3),who(g,4)};M m;for(;t<cap*2&&!over(g);t++){m=think(g,g.turn?foe:me,seen);int side=g.turn;if(show){draw(g);printf("%s %d -> %d,%d hit %d %d type %d\n\n",side?"FOE":"me",m.p,m.to/W,m.to%W,m.h1,m.h2,m.type);}
   if(m.p==3||m.p==4)mv[side][m.p-3]++;if(!side){heroMoves[string(1,"WAZKQBHR"[max<int>(0,m.p)])]++;if(m.type==1)bursts++;}if(m.h1==3||m.h1==4||m.h2==3||m.h2==4)kn++;
   play(g,m);seen[key(g)]++;tt++;for(int k=0;k<2;k++){int o=g.pos[3+k]<0?0:who(g,3+k);if(o>0)own[k]++;if(o&&pw[k]&&o!=pw[k])sw[k]++;if(o)pw[k]=o;}if(g.pos[4]>=0&&gap(g.pos[4],g.pos[5])<=1)adjQ++;}
  int o=over(g);T.push_back((t+1)/2);if(o>0){win++;TW.push_back((t+1)/2);by[m.type==3?"SEAT":HOMEW&&g.hp?"HOME":(HOLD&&g.hold>=HOLD)?"HOLD":string(1,"WAZKQBHR"[m.p<0?6:min<int>(m.p,7)])]++;if(g.pos[0]<0||g.pos[1]<0)lost2++;}else if(o<0){lose++;by[string("x")+"WAZKQBHR"[m.p<0?6:min<int>(m.p,7)]]++;}else stall++;}
 sort(T.begin(),T.end());sort(TW.begin(),TW.end());auto q=[](vector<int>&x,double f){return x.empty()?0:x[min<size_t>(x.size()-1,x.size()*f)];};
 printf("win %d%% lose %d%% stall %d%% (n %d) | turns all %d/%d/%d, won %d/%d/%d | a game: king changes hands %.1f, queen %.1f, kneels %.1f, bursts %.1f | yours: king %d%% queen %d%% | moved by you K %.1f Q %.1f, by him K %.1f Q %.1f | queen beside him %d%% | won with a hero down %d%% |",100*win/n,100*lose/n,100*stall/n,n,q(T,.1),q(T,.5),q(T,.9),q(TW,.1),q(TW,.5),q(TW,.9),sw[0]/n,sw[1]/n,kn/n,bursts/n,int(100*own[0]/tt),int(100*own[1]/tt),mv[0][0]/n,mv[0][1]/n,mv[1][0]/n,mv[1][1]/n,int(100*adjQ/tt),win?int(100*lost2/win):0);
 for(auto&x:by)printf(" %s:%d",x.first.c_str(),x.second);printf(" | your moves");double hm=0;for(auto&x:heroMoves)hm+=x.second;for(auto&x:heroMoves)printf(" %s %d%%",x.first.c_str(),int(100*x.second/hm));puts("");}
