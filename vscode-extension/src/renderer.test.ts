import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  decodeXmlEntities,
  parseStyle,
  renderDrawio,
  stripHtml,
} from "./renderer";

test("parseStyle splits draw.io style strings", () => {
  const style = parseStyle(
    "rounded=1;whiteSpace=wrap;html=1;dashed=1;fillColor=#d5e8d4;strokeColor=#82b366;",
  );
  assert.equal(style.rounded, "1");
  assert.equal(style.dashed, "1");
  assert.equal(style.fillColor, "#d5e8d4");
  assert.equal(style.strokeColor, "#82b366");
});

test("stripHtml unescapes entities and removes tags", () => {
  assert.equal(stripHtml("核心（交换机）"), "核心（交换机）");
  assert.equal(stripHtml("&lt;b&gt;nginx&lt;/b&gt;"), "nginx");
  assert.equal(decodeXmlEntities("A &amp; B"), "A & B");
});

test("renderDrawio reports empty and invalid input", () => {
  assert.deepEqual(renderDrawio("").pages, []);
  assert.match(renderDrawio("").warnings[0] ?? "", /empty/i);
  assert.match(renderDrawio("<note>not a diagram</note>").warnings[0] ?? "", /Not a Draw.io/);
});

test("renderDrawio converts a simple mxfile into SVG", () => {
  const xml = `<?xml version="1.0"?>
<mxfile>
  <diagram name="Demo">
    <mxGraphModel pageWidth="400" pageHeight="300">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="box" value="API Gateway" style="rounded=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1">
          <mxGeometry x="40" y="40" width="160" height="60" as="geometry" />
        </mxCell>
        <mxCell id="svc" value="User Service" style="ellipse;fillColor=#d5e8d4;strokeColor=#82b366;" vertex="1" parent="1">
          <mxGeometry x="240" y="40" width="120" height="60" as="geometry" />
        </mxCell>
        <mxCell id="e1" style="endArrow=classic;strokeColor=#6c8ebf;" edge="1" parent="1" source="box" target="svc">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;
  const result = renderDrawio(xml);
  assert.equal(result.pages.length, 1);
  assert.equal(result.pages[0]?.name, "Demo");
  const svg = result.pages[0]?.svg ?? "";
  assert.match(svg, /<svg /);
  assert.match(svg, /API Gateway/);
  assert.match(svg, /User Service/);
  assert.match(svg, /<rect /);
  assert.match(svg, /<ellipse /);
  assert.match(svg, /<line /);
});

test("self-closing mxCell tags do not swallow following vertices", () => {
  const xml = `<mxfile><diagram name="P"><mxGraphModel>
    <mxCell id="0" />
    <mxCell id="1" parent="0" />
    <mxCell id="a" value="Left" vertex="1" parent="1"><mxGeometry x="10" y="10" width="80" height="40" as="geometry" /></mxCell>
    <mxCell id="b" value="Right" vertex="1" parent="1"><mxGeometry x="120" y="10" width="80" height="40" as="geometry" /></mxCell>
  </mxGraphModel></diagram></mxfile>`;
  const svg = renderDrawio(xml).pages[0]?.svg ?? "";
  assert.match(svg, /Left/);
  assert.match(svg, /Right/);
});

test("renderDrawio previews the repo access-layer diagram", () => {
  const xml = readFileSync(
    join(__dirname, "..", "test", "fixtures", "access-layer.drawio"),
    "utf8",
  );
  const result = renderDrawio(xml);
  assert.equal(result.pages.length, 1);
  const svg = result.pages[0]?.svg ?? "";
  assert.match(svg, /核心（交换机）/);
  assert.match(svg, /汇聚交换机/);
  assert.match(svg, /接入交换机/);
  assert.match(svg, /反向代理/);
  assert.match(svg, /nginx/);
  assert.match(svg, /VRRP/);
});
