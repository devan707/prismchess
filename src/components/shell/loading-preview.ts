/**
 * The two loading pictures, shrunk to a few hundred bytes so they travel inside
 * the page itself. They show, soft, until the sharp ones have arrived. Android
 * also keeps its icon screen up until the page draws a picture, and these are the
 * first ones it can draw.
 *
 * After changing the art, make them again: blur the picture (about 26 pixels),
 * then tall.webp at 48 by 96 and wide.webp at 96 by 54, as WebP at quality 60.
 */
export const TALL_PREVIEW =
  "data:image/webp;base64,UklGRpABAABXRUJQVlA4IIQBAADQDACdASowAGAAPqFCmEmmJCKhOrd4AMAUCWUAyjR8cL7MaD29b+GWMrUhsQ2yY6PLyEc62iieNiKJfxBUGNhvw8aawJS0zUlY3Ne3kwzRqbQopzPEYYmU2MZDFjXU1J1mE2cnfiLY49qgQEw0KYAA/viHNDP2eFVbngMHHccSvC+d4vgJVIWNGH6iR7pit9GrnQrYxrSR0AuLaCP75TatIzkfvUZQzVvRYqctRRVqjZLxX5el2jqswmz3MHEdC9IKMIKRwTOp+8ljQe1edHEp9N/QAA8F+V/nxMr6ezV16A57XlN8Ey2L7OSiSdLvceomwGfWCyt48kjpFazKsUirWi/KI8JUAG+8HvIEtD8HTn12y9VhLvgyJM1xk9kzQM87b0LaQjM57NdKELUmt22kvkuUsf32xDZad1n/OhNS/43NCC6N9flLEoTugETky/toMEnFgIY2Ia7FHrDkWs3eeRLbB84RMaPrSl0BMkcTsJzctY2uDTdLw/sM+Iq5s3tBo6AA";
export const WIDE_PREVIEW =
  "data:image/webp;base64,UklGRrQBAABXRUJQVlA4IKgBAAAQDgCdASpgADYAPqlGnkmmJCMhM/iLiMAVCWUAzuRMyiGI3IdgBNy2O8aIExpfwkFaMDnsaZVWNpVHZO+c1PpJZZrJIzimf9BU5fRPe4AUeRX8JIm/8DuFy6ltty37vkqdkhVYSnmU3JCnB27Bw496YMivIjtuelQgAP76ARanFdUWhqT7HvEvFuYnSNPXlBXViSolGrG/tbfmHknKagcZVysoFoStWv4fpkdasO5RUHXspCfY3mco+FTkhDG3BEAwj2NxfXvi7EaOZ5B5snykNALLRVLGRlWl8h8iKAQbJ/qAqRSEdDON78u4HuVvyiS95JOjbwqqpsRPoYk7hjhtzLNn/JpSKVW1qVAx+d5PYOyuFYu0zPsRZhjZiOJTZ44F9Xe/rlqvjowJaEp5TOlLRneDcaW6UyDRXBAEIBOSsJVd8eLPvU78kV2Gj3t/FOA5umuv+5t4pYDgojdstQn2e6AqAWBuQ/k6ml+xAgV7G6J3t+XlPC9crtGFABkb5sURWqxyGXlndjrQOjvU8caQgjL33DCgRt6N6r/U6wjRShfvwS5qAAAA";
