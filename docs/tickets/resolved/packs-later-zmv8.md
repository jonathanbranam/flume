---
id: fl-zmv8
title: "Packs, later: same-named packs, archives, excluding parts of a pack"
kind: feature
created: 2026-12-06
created_by: external:advisor/packs
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-j4dn]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: moved to flume task ajbf.

## The ask

The parts of packs that come after the first version (fl-j4dn), kept here so they are not lost. Nothing is built from this ticket until the human picks an item; each item may become its own ticket.

## Design

Not designed yet. The items, from the human (2026-12-06):

- **Same-named packs.** Install two packs that share a name (someone else's `kfp` and mine) by giving one a different local name. The local folder name may differ from the name in the source. A CLI command does it; it fails when the local name exists with a different source URL.
- **Packs as archives.** Install a pack from a tar.gz or zip file holding the same flat layout as a packs repo, so a packs-only repo can ship versioned releases.
- **Turning parts of a pack on and off.** The whole pack is always installed, but the packs config can exclude parts of it (or select only some), e.g. skip a project pack's guide that would supersede the user's workspace guide or a workspace pack's. Terms (exclude/select, or allow/deny) to be settled.
- **Warn about local edits before an update.** An optional check: for a pack installed from git, compare the installed folder with the recorded version and, if the user edited it, warn and stop: resolve or remove the edits, or update with force. Until then an update overwrites the folder and git history is the backup.
- **A content hash for packs from a local folder.** A folder source has no commit; flume could compute a platform-independent SHA-256 of the pack's files (their relative paths and contents, in a fixed order) and record it in place of the commit. Its only use case, in the human's words: a warning about local edits, and a double-check that the installed pack matches the source (a file changed in the source without its version changing). Hashing the source pack and the installed folder and comparing them would show both. Not sure it is worth it; for git sources the commit already moves.
- **A shortcut to the standard flume packs repo.** A short CLI option on `flume pack install` that points at the public flume packs GitHub repo, once that repo exists.

## Discussion (for reference, not authoritative)

The human, 2026-12-06 (to advisor packs, verbatim, dictated):

"Agree with this. In terms of MVP, I think this is very close. Let's make sure we have a long-term plan ticket or roadmap item to cover future needs.

Here are a few non-MVP needs:

* To resolve packs that have identical names. I can't control if somebody names their pack KFP and I name my pack KFP, so I should be able to install both of those and resolve the naming issue locally. Even if the local folder name that I install to is different than the remote, that should be acceptable. That would be a CLI command. It would fail if it exists and the URL doesn't match, or whatever.
* The TarGZ would be non-MVP.
* Non-MVP would be turning parts of the pack on and off. This is something we'll all want for sure, but it can come much later. That would be after installing the pack. The PAC YAML would support some level of either an excludes list or an allows list, like an allow list and a block list, whatever those are called. Use the correct, politically correct terms: deny list and allow list, or maybe just excludes or selects. We can work on the terminology, but basically users should be able to either exclude a list of which things to not install or not take into effect. They should all be installed, but they should be able to say, "I don't want this guide installed because I prefer something else."
* Maybe they install a project pack, but it has a guide that would supersede their workspace file or their workspace pack. They want to just skip that from the project pack installation. That would be the use case there, and they could go either way, right? Exclude these, or only install these other ones."

The human, 2026-12-06 (to advisor packs, verbatim): "Oh, I was thinking we could also have a short CLI parameter that points at the standard Flume packs GitHub repo, but that doesn't exist yet, so we can just put that in the future ticket." (Update is in fl-j4dn's MVP: "Yeah, let's include update in the MVP.")

The human, 2026-12-06 (to advisor packs, verbatim, dictated): "Under 14, I want to be explicit about how this works. I'm not sure exactly what you mean here. Updating replaces the pack whenever you're changing. Updating the pack will completely overwrite the pack folder, so if the user has made any changes, they will be lost, and they'll be in Git history. That's the backup here.

If the user says, "Oh shoot, I accidentally edited my pack and didn't realize it," Flume is not responsible for doing any diffs or checking that at this point in time. You could add that to the packs later ticket.

An optional sanity check for Flume would be: for Git-based pack installations, Flume could do a comparison to see if the user has any local edits and just give a warning. Tell the user, "Hey, you've edited this locally. Please either resolve these edits, remove them, or run a force command to update it." That's not something we're shipping now."

The human, 2026-12-06 (to advisor packs, verbatim, dictated): "Something maybe for later, just as an idea, is: is there a platform-independent way to compute SHA-256 or something for a local pack, like a pack that doesn't come from Git, and store that as the SHA or commit? Anyway, let's put that in maybe just later because I'm really not actually sure of the use case for it. It seems like a nice check that would enable us to do the same check if the user has modified the pack after installation. Let's put that in the packs later ticket"

The human, 2026-12-06 (to advisor packs, verbatim, dictated): "It's pretty compelling. Let's just stick with PAC. I'm fine with that.

The use case: I think the use case, mostly for the SHA-256, the only use case I can think of, is for giving a warning for local editing. I can't, so you should just make it clear that that's the only use case I can think of, and I'm not sure that it's necessarily worth it.

The idea is that if flume could do the SHA-256 over the pack folder, as well as the original pack definition folder, as well as the installation folder, then it could tell me. I could ensure that I'm actually running the same version and also get a warning if I've edited it. That's the only use case. It's kind of like a double-check: if somebody changed a file in the pack but didn't update the version, then it could tell me that. I suppose I could do the same. You could do the same thing with GitHub as well, but the GitHub commit will at least have moved, so we know. Even if the pack version didn't change, the commit moved, and we could do a diff in GitHub.

Anyway, that's the idea. Let's stick with PAC, and this ticket looks really good. I'm very, very happy with it, so let's go ahead and build it. When that's done, or we should have just built a very simple Vitest pack or something like that. The guide there is really on Vitest configuration or setup. I want the guide to be clear that this is a thing you need to do one time in the description of the guide."
