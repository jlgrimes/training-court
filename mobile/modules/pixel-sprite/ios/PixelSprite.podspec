Pod::Spec.new do |s|
  s.name           = 'PixelSprite'
  s.version        = '1.0.0'
  s.summary        = 'Nearest-neighbor, integer-scaled pixel sprite view for Training Court'
  s.description    = 'UIImageView that renders pixel art crisply (CSS image-rendering: pixelated).'
  s.author         = 'Training Court'
  s.homepage       = 'https://trainingcourt.app'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,swift}'
end
