<script lang="ts">
  import { about, aboutModel } from '../about';
  import { tunings } from '../instruments';

  const model = aboutModel(about, tunings);
</script>

<section class="about" aria-labelledby="about-title">
  <h2 id="about-title">About Omuziki Studio</h2>

  <p>
    Omuziki Studio is a tribute to traditional Ugandan instruments. It
    credits the musical traditions of Uganda and the people who keep them
    alive. Sounds are synthesised on your device and are not recordings of
    any musician.
  </p>

  <h3>Under review</h3>
  <p>
    The following has not yet been reviewed by Ugandan musicians or a
    cultural institution (TBC):
  </p>
  <ul class="tbc-data">
    {#each model.tbcData as item (item)}
      <li>{item}</li>
    {/each}
  </ul>

  {#if model.tbcInstrumentIds.length > 0}
    <ul class="tbc-badges">
      {#each model.tbcInstrumentIds as id (id)}
        <li>{id} <span class="badge">tuning under review</span></li>
      {/each}
    </ul>
  {/if}

  {#if model.consultant}
    <h3>Cultural consultant</h3>
    <p class="consultant">{model.consultant}</p>
  {/if}

  <h3>Future work</h3>
  <p>These instruments are planned but are not playable yet:</p>
  <ul class="future">
    {#each model.futureInstruments as name (name)}
      <li>{name}</li>
    {/each}
  </ul>

  <h3>Privacy</h3>
  <p>
    No personal data is collected. No accounts, no analytics. Your audio
    stays on your device.
  </p>
</section>

<style>
  .about {
    max-width: 40rem;
    margin: 0 auto;
    padding: 1rem;
  }
  .badge {
    font-size: 0.8em;
    padding: 0.1em 0.5em;
    border: 1px solid currentColor;
    border-radius: 999px;
  }
</style>
