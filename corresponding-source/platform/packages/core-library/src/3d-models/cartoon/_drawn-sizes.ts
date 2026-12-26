/** Written by world-sdk/tooling/pack-drawn.mjs: file sizes, triangles, bounds and the boxes people bump into. */
export interface DrawnSize { levels: { bytes: number; triangles: number }[]; min: number[]; max: number[]; solid: { min: number[]; max: number[] }[] }
export const DRAWN_SIZES: Record<string, DrawnSize> = {
 "simple-small-plane": {
  "levels": [
   {
    "bytes": 710192,
    "triangles": 27573
   },
   {
    "bytes": 399132,
    "triangles": 15773
   },
   {
    "bytes": 203404,
    "triangles": 7995
   }
  ],
  "min": [
   -5.382,
   0,
   -4.142
  ],
  "max": [
   5.382,
   4.075,
   4.142
  ],
  "solid": [
   {
    "min": [
     -0.856,
     0.837,
     -3.336
    ],
    "max": [
     0.857,
     2.952,
     3.309
    ]
   },
   {
    "min": [
     -5.335,
     2.581,
     -1.811
    ],
    "max": [
     5.335,
     3.021,
     0.029
    ]
   },
   {
    "min": [
     -0.196,
     2.241,
     1.347
    ],
    "max": [
     0.196,
     4.027,
     4.095
    ]
   },
   {
    "min": [
     -2.175,
     2.18,
     1.847
    ],
    "max": [
     2.175,
     2.424,
     3.257
    ]
   },
   {
    "min": [
     -0.477,
     0.497,
     -4.103
    ],
    "max": [
     0.477,
     3.464,
     -3.289
    ]
   },
   {
    "min": [
     1.436,
     0.04,
     -1.538
    ],
    "max": [
     1.983,
     1.044,
     -0.534
    ]
   },
   {
    "min": [
     -1.983,
     0.04,
     -1.538
    ],
    "max": [
     -1.436,
     1.044,
     -0.534
    ]
   },
   {
    "min": [
     -0.239,
     0.039,
     -3.009
    ],
    "max": [
     0.239,
     0.918,
     -2.131
    ]
   }
  ]
 }
};
