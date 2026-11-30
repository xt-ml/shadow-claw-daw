import test from "node:test";
import assert from "node:assert/strict";
import { decodeDawProject } from "./decode-daw-project.js";
import { encodeZip } from "../shadow-claw-daw-zip/encode-zip.js";

test("covers error and fallback XML branches in decodeDawProject", async () => {
  const enc = new TextEncoder();

  // Missing project.xml
  const noProjZip = encodeZip([
    {
      name: "metadata.xml",
      data: enc.encode("<MetaData><Title>X</Title></MetaData>"),
    },
  ]);
  await assert.rejects(
    () => decodeDawProject(noProjZip),
    /missing project\.xml/i,
  );

  // Wrong root tag
  const badRootZip = encodeZip([
    { name: "project.xml", data: enc.encode("<NotProject />") },
  ]);
  await assert.rejects(
    () => decodeDawProject(badRootZip),
    /Invalid DAWproject root tag/i,
  );

  // Malformed metadata + missing attributes on TimeSignature, Track, Equalizer Band, Points, Clip, Marker
  const sparseXml = `<?xml version="1.0" encoding="UTF-8"?>
<Project version="1.0">
<Transport>
  <Tempo value="128" />
  <TimeSignature />
</Transport>
<Structure>
  <Track id="t1">
    <Channel>
      <Devices>
        <Equalizer>
          <Band />
          <Band type="highpass" order="4">
            <Freq />
            <Gain />
            <Q />
          </Band>
        </Equalizer>
        <Device deviceRole="audioFX">
          <State path="presets/bad.json" />
        </Device>
      </Devices>
    </Channel>
  </Track>
  <Track id="t2" name="NoChannelTrack" />
</Structure>
<Arrangement>
  <Lanes>
    <Lanes track="t1">
      <Points>
        <Point />
        <RealPoint time="1.5" value="0.5" />
      </Points>
      <Clips>
        <Clip>
          <Audio />
          <Points target="gain">
            <Point />
            <RealPoint time="0.5" value="0.7" />
          </Points>
          <Notes>
            <Note />
          </Notes>
        </Clip>
      </Clips>
    </Lanes>
    <Lanes track="missing-track" />
  </Lanes>
  <Markers>
    <Marker />
    <Marker id="m2" name="Drop" time="8" duration="4" color="#0f0" lowFrequency="80" highFrequency="2000" />
  </Markers>
</Arrangement>
</Project>`;

  const sparseZip = encodeZip([
    {
      name: "metadata.xml",
      data: enc.encode("<MetaData><Title></Title></MetaData>"),
    },
    { name: "presets/bad.json", data: enc.encode("{invalid json") },
    { name: "project.xml", data: enc.encode(sparseXml) },
  ]);

  const decoded = await decodeDawProject(sparseZip);
  assert.equal(decoded.bpm, 128);
  assert.deepEqual(decoded.signature, [4, 4]);
  assert.equal(decoded.tracks.length, 2);
  assert.equal(decoded.labels.length, 2);

  // Also test completely malformed metadata.xml catching parse error
  const badMetaZip = encodeZip([
    { name: "metadata.xml", data: enc.encode("<<<not xml") },
    {
      name: "project.xml",
      data: enc.encode(
        `<Project version="1.0"><Structure /><Arrangement /></Project>`,
      ),
    },
  ]);
  const decodedBadMeta = await decodeDawProject(badMetaZip);
  assert.equal(decodedBadMeta.name, "Imported DAWproject");
});
