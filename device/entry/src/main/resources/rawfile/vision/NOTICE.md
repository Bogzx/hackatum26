# ppocr_det.ms

PP-OCRv4 mobile text detector (PaddleOCR, Apache-2.0), from RapidOCR's ONNX export
`ch_PP-OCRv4_det_mobile.onnx` (4,745,517 bytes,
sha256 `d2a7720d45a54257208b1e13e36a8479894cb74155a5efe29462512d42f49da9`; RapidOCR publishes its model
conversions under Apache-2.0).

Converted with MindSpore Lite `converter_lite` 2.3.1 (linux-x64):

```
converter_lite --fmk=ONNX --modelFile=ch_PP-OCRv4_det_mobile.onnx --outputFile=ppocr_det --inputShape=x:1,3,736,352
```

The converter makes the input NHWC: `x` is float32 [1, 736, 352, 3] on the phone (both sides must divide by 32).
Result: 4,207,480 bytes, sha256 `1248150222e989a7ca42079f95fa428c23385f9b73b347cf84fc835affc7c5dc`.
