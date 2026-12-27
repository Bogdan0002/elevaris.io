import type { PartsVehicle } from './parts-map'

/** The four tires on /tire-studio/car.webp and truck.webp (1280 x 720), traced along the rubber. `c` is the middle of the rim. */
export type TireSpot = 'fd' | 'fp' | 'rd' | 'rp'
export const TIRE_SPOTS: TireSpot[] = ['fd', 'fp', 'rd', 'rp']
export const TIRE_NAMES: Record<TireSpot, string> = { fd: 'Front driver side', fp: 'Front passenger side', rd: 'Rear driver side', rp: 'Rear passenger side' }

export const TIRE_SHAPES: Record<PartsVehicle, Record<TireSpot, { d: string; c: [number, number] }>> = {
  car: {
    fp: { c: [346, 452], d: 'M325 360C335 359 346 361 355 364C364 367 373 374 380 380C387 386 392 394 395 402C398 410 400 420 400 430C400 440 400 450 398 460C396 470 392 480 388 488C384 496 379 502 372 508C365 514 357 519 348 522C339 525 328 526 318 526C308 526 298 523 290 520C282 517 275 513 270 506C265 499 261 488 259 480C257 472 256 464 256 455C256 446 257 435 260 425C263 415 266 404 272 395C278 386 286 378 295 372C304 366 315 361 325 360Z' },
    fd: { c: [576, 564], d: 'M560 466C570 466 582 469 590 473C598 477 604 482 610 488C616 494 622 501 625 510C628 519 630 530 631 540C632 550 631 561 628 572C625 583 620 595 615 605C610 615 603 624 596 630C589 636 580 641 572 644C564 647 554 648 545 647C536 646 528 641 520 636C512 631 505 624 500 615C495 606 491 594 489 585C487 576 486 569 487 560C488 551 491 540 495 530C499 520 504 509 510 500C516 491 524 482 532 476C540 470 550 466 560 466Z' },
    rp: { c: [768, 214], d: 'M750 131C759 131 772 133 780 137C788 141 795 148 800 155C805 162 808 172 810 180C812 188 812 196 811 205C810 214 808 226 805 235C802 244 796 254 790 262C784 270 777 276 770 280C763 284 758 287 750 288C742 289 733 288 725 284C717 280 708 272 703 265C698 258 695 248 692 240C689 232 687 224 687 215C687 206 688 195 691 185C694 175 698 165 703 157C708 149 716 142 724 138C732 134 741 131 750 131Z' },
    rd: { c: [994, 326], d: 'M985 244C995 244 1003 244 1010 247C1017 250 1023 256 1027 262C1031 268 1034 276 1035 285C1036 294 1036 304 1034 315C1032 326 1029 340 1025 350C1021 360 1015 371 1008 378C1001 385 993 391 985 394C977 397 970 398 962 398C954 398 945 395 938 392C931 389 925 384 920 378C915 372 912 363 910 355C908 347 908 339 909 330C910 321 912 310 915 300C918 290 922 280 928 272C934 264 942 255 952 250C962 245 975 244 985 244Z' },
  },
  truck: {
    fp: { c: [346, 464], d: 'M335 357C347 356 356 358 365 362C374 366 384 374 390 382C396 390 400 400 402 410C404 420 404 429 403 440C402 451 399 467 395 478C391 489 387 499 380 508C373 517 364 526 355 532C346 538 334 544 325 546C316 548 309 548 300 545C291 542 278 536 270 530C262 524 255 515 250 507C245 499 242 490 240 480C238 470 239 460 241 450C243 440 246 430 250 420C254 410 260 399 268 390C276 381 284 374 295 368C306 362 323 358 335 357Z' },
    fd: { c: [574, 576], d: 'M555 466C566 466 580 468 590 472C600 476 612 483 618 490C624 497 626 506 628 515C630 524 630 533 629 545C628 557 624 573 620 585C616 597 612 608 605 618C598 628 589 638 580 645C571 652 560 658 550 660C540 662 530 661 520 658C510 655 500 648 492 642C484 636 476 629 472 620C468 611 466 600 465 590C464 580 466 569 468 558C470 547 475 536 480 525C485 514 492 504 500 495C508 486 516 479 525 474C534 469 544 466 555 466Z' },
    rp: { c: [764, 216], d: 'M750 123C760 123 772 127 780 132C788 137 795 144 800 152C805 160 807 170 808 180C809 190 808 199 806 210C804 221 801 235 796 245C791 255 785 265 778 272C771 279 762 285 755 288C748 291 742 293 735 292C728 291 718 288 710 283C702 278 696 270 690 262C684 254 680 244 677 235C674 226 674 215 675 205C676 195 678 185 682 175C686 165 693 154 700 147C707 140 714 134 722 130C730 126 740 123 750 123Z' },
    rd: { c: [991, 310], d: 'M970 215C979 215 991 218 1000 222C1009 226 1017 231 1022 238C1027 245 1030 252 1032 262C1034 272 1033 284 1032 295C1031 306 1028 319 1024 330C1020 341 1014 352 1008 360C1002 368 993 376 985 380C977 384 968 387 960 387C952 387 943 384 935 380C927 376 918 370 912 362C906 354 902 344 900 335C898 326 898 320 899 310C900 300 902 289 906 278C910 267 916 254 922 245C928 236 937 227 945 222C953 217 961 215 970 215Z' },
  },
}

/** "All four", "Front two" or the names, the way a customer would say it. */
export function tiresLabel(spots: TireSpot[]): string {
  const has = (spot: TireSpot) => spots.includes(spot)
  if (spots.length === 4) return 'All four'
  if (spots.length === 2 && has('fd') && has('fp')) return 'Front two'
  if (spots.length === 2 && has('rd') && has('rp')) return 'Rear two'
  if (spots.length === 2 && has('fd') && has('rd')) return 'Both on the driver side'
  if (spots.length === 2 && has('fp') && has('rp')) return 'Both on the passenger side'
  if (spots.length === 3) return `All but the ${TIRE_NAMES[TIRE_SPOTS.find((spot) => !has(spot))!].toLowerCase()}`
  return TIRE_SPOTS.filter(has).map((spot) => TIRE_NAMES[spot]).join(', ')
}

/** Tread depth is measured in 32nds of an inch. Facts any tire shop would tell you; not a verdict on the customer's tire. */
export const TREAD_NEW = 10
export function readTread(depth: number): { word: string; text: string } {
  if (depth >= 7) return { word: 'Plenty left', text: 'New tires start around 10/32. Yours would still have most of their life in them.' }
  if (depth >= 5) return { word: 'About half', text: 'Still fine on dry roads. Keep an eye on them once the rain starts.' }
  if (depth >= 3) return { word: 'Getting thin', text: 'Around 4/32, a tire stops moving water the way it should. Good time to get a price.' }
  if (depth >= 1) return { word: 'Worn out', text: 'In most states 2/32 is the legal limit. If you see all of Lincoln’s head, they’re due.' }
  return { word: 'Bald', text: 'Nothing left to push water away, and the cords can start to show. Don’t put this one off.' }
}
