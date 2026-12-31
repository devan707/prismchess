# gt.sh tag "maps" '{hunt}' [N]
(timeout 57 sh -c "for m in $2; do node tune3.mjs normal ${4:-30} \$m '$3'; done" > t-n$1 2>&1 &)
