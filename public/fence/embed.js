/* Puts the fence designer into a page:
   <script async src="https://www.elevaris.app/fence/embed.js" data-fence="company-name" data-title="Design your fence"></script>
   It adds one frame where the script stands and changes nothing else on the page. */
(function () {
  var script = document.currentScript
  var name = script && script.getAttribute('data-fence')
  if (!name || !/^[a-z0-9-]{3,80}$/.test(name)) return
  var home = new URL(script.src).origin
  var least = 560
  var most = 2400
  var frame = document.createElement('iframe')
  frame.src = home + '/embed/fence/' + name + (script.getAttribute('data-view') === 'plan' ? '?view=plan' : '')
  frame.title = script.getAttribute('data-title') || 'Fence designer'
  frame.allow = 'clipboard-write'
  frame.referrerPolicy = 'strict-origin-when-cross-origin'
  frame.style.cssText = 'display:block;width:100%;border:0;height:' + Math.max(least, Math.min(820, window.innerHeight || 820)) + 'px'
  script.parentNode.insertBefore(frame, script.nextSibling)
  window.addEventListener('message', function (event) {
    // Another frame or another website could send the same words, so both have to match.
    if (event.origin !== home || event.source !== frame.contentWindow) return
    var data = event.data
    if (!data || data.type !== 'elevaris-fence:height' || typeof data.height !== 'number' || !isFinite(data.height)) return
    frame.style.height = Math.max(least, Math.min(most, Math.ceil(data.height))) + 'px'
  })
})()