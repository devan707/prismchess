# each line of stdin is one setting; 4 at a time, at most 50 seconds each
f(){ r=$(timeout 50 ./mantle $1); echo "$1 => ${r:-too slow}" | sed 's/ | moved by.*won with/ | won with/; s/ | your moves.*//'; }; export -f f; xargs -P4 -d'\n' -I{} bash -c 'f "{}"' | sort
